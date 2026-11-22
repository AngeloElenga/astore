<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use Illuminate\Http\Request;

class AuditController extends Controller
{
    public function index(Request $request)
    {
        $data = $request->validate([
            'user_id'      => ['nullable', 'integer'],
            'area'         => ['nullable', 'in:admin,vendor'],
            'search'       => ['nullable', 'string', 'max:100'],
            'subject_type' => ['nullable', 'string', 'max:60'],
            'subject_id'   => ['nullable', 'integer'],
            'from'         => ['nullable', 'date'],
            'to'           => ['nullable', 'date'],
        ]);

        $page = AuditLog::with('user')
            ->when($data['user_id'] ?? null, fn ($q, $v) => $q->where('user_id', $v))
            ->when($data['area'] ?? null, fn ($q, $v) => $q->where('area', $v))
            ->when($data['subject_type'] ?? null, fn ($q, $v) => $q->where('subject_type', $v))
            ->when($data['subject_id'] ?? null, fn ($q, $v) => $q->where('subject_id', $v))
            ->when($data['search'] ?? null, fn ($q, $s) => $q->where(fn ($w) => $w
                ->where('label', 'like', '%' . addcslashes($s, '%_\\') . '%')
                ->orWhere('action', 'like', '%' . addcslashes($s, '%_\\') . '%')))
            ->when($data['from'] ?? null, fn ($q, $v) => $q->where('created_at', '>=', $v))
            ->when($data['to'] ?? null, fn ($q, $v) => $q->where('created_at', '<=', $v . ' 23:59:59'))
            ->latest('id')
            ->paginate(30);

        return response()->json([
            'data' => $page->getCollection()->map->toApi(),
            'meta' => ['currentPage' => $page->currentPage(), 'lastPage' => $page->lastPage(), 'total' => $page->total()],
        ]);
    }
}
