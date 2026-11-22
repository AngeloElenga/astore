<?php

namespace App\Console\Commands;

use App\Models\User;
use App\Services\Notifier;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;

/**
 * Sauvegarde de la base (et, avec --files, des images envoyées) dans storage/app/backups.
 * Les plus anciennes sont supprimées après BACKUP_KEEP_DAYS jours.
 * Avec BACKUP_DISK (ex. s3), une copie part aussi hors du serveur : indispensable si le disque lâche.
 */
class BackupDatabase extends Command
{
    protected $signature = 'backup:run {--files : inclure aussi les images (storage/app/public)}';

    protected $description = 'Sauvegarde la base de données (et les images) et supprime les anciennes sauvegardes';

    public function handle(): int
    {
        $dir = storage_path('app/backups');
        File::ensureDirectoryExists($dir);
        $stamp = now()->format('Y-m-d_His');

        try {
            $files = [$this->dumpDatabase($dir, $stamp)];
            if ($this->option('files')) {
                $files[] = $this->zipUploads($dir, $stamp);
            }
        } catch (\Throwable $e) {
            report($e);
            $this->error('Sauvegarde échouée : ' . $e->getMessage());
            $this->alertAdmins('La sauvegarde automatique a échoué : ' . $e->getMessage());

            return self::FAILURE;
        }

        // Copie hors du serveur
        if ($disk = config('astore.backup.disk')) {
            foreach ($files as $file) {
                $stream = fopen($file, 'r');
                Storage::disk($disk)->put('astore-backups/' . basename($file), $stream);
                is_resource($stream) && fclose($stream);
            }
        }

        // Nettoyage local
        $limit = now()->subDays((int) config('astore.backup.keep_days', 14))->getTimestamp();
        foreach (File::files($dir) as $old) {
            if ($old->getMTime() < $limit) {
                File::delete($old->getPathname());
            }
        }

        cache()->forever('backup:last_success', now()->toIso8601String());
        $this->info('Sauvegarde terminée : ' . implode(', ', array_map('basename', $files)));

        return self::SUCCESS;
    }

    private function dumpDatabase(string $dir, string $stamp): string
    {
        $name   = config('database.default');
        $config = config("database.connections.{$name}");

        if ($config['driver'] === 'sqlite') {
            $target = "{$dir}/db_{$stamp}.sqlite";
            File::copy($config['database'], $target);

            return $target;
        }

        throw_unless(in_array($config['driver'], ['mysql', 'mariadb'], true), new \RuntimeException("Base {$config['driver']} non prise en charge"));

        $sql = "{$dir}/db_{$stamp}.sql";
        $process = new Process([
            config('astore.backup.mysqldump', 'mysqldump'),
            '--host=' . $config['host'],
            '--port=' . $config['port'],
            '--user=' . $config['username'],
            '--single-transaction', '--quick', '--routines', '--default-character-set=utf8mb4',
            '--result-file=' . $sql,
            $config['database'],
        ], null, ['MYSQL_PWD' => (string) $config['password']], null, 900);   // le mot de passe ne passe pas en clair dans la commande
        $process->mustRun();

        // Compression (une base de 200 Mo tient en ~20 Mo)
        $gz = "{$sql}.gz";
        $in = fopen($sql, 'rb');
        $out = gzopen($gz, 'wb6');
        while (! feof($in)) {
            gzwrite($out, fread($in, 1024 * 512));
        }
        fclose($in);
        gzclose($out);
        File::delete($sql);

        return $gz;
    }

    private function zipUploads(string $dir, string $stamp): string
    {
        $target = "{$dir}/fichiers_{$stamp}.zip";
        $zip = new \ZipArchive();
        throw_unless($zip->open($target, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) === true, new \RuntimeException('Impossible de créer le zip'));

        $root = storage_path('app/public');
        foreach (File::allFiles($root) as $file) {
            $zip->addFile($file->getPathname(), $file->getRelativePathname());
        }
        $zip->close();

        return $target;
    }

    private function alertAdmins(string $message): void
    {
        try {
            foreach (User::adminsWho('settings.manage') as $admin) {
                app(Notifier::class)->notify($admin, 'system.backup_failed', 'Sauvegarde échouée', $message, []);
            }
        } catch (\Throwable) {
        }
    }
}
