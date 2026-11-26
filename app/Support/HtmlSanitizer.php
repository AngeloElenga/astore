<?php

namespace App\Support;

use DOMDocument;
use DOMElement;
use DOMNode;

/**
 * Nettoie le HTML d'un texte mis en forme (documents légaux) : seules les balises de mise en forme sont
 * gardées (gras, italique, souligné, couleurs, titres, listes, liens, alignement). Scripts, iframes,
 * événements (onclick…), styles dangereux et liens « javascript: » sont supprimés.
 * Un texte sans balise (ancien format) est converti en paragraphes.
 */
final class HtmlSanitizer
{
    /** Balise => attributs autorisés */
    private const TAGS = [
        'p' => ['style'], 'br' => [], 'hr' => [],
        'h2' => ['style'], 'h3' => ['style'], 'h4' => ['style'],
        'strong' => [], 'b' => [], 'em' => [], 'i' => [], 'u' => [], 's' => [], 'strike' => [], 'sub' => [], 'sup' => [],
        'span' => ['style'], 'font' => ['color'], 'mark' => ['style'],
        'ul' => [], 'ol' => [], 'li' => ['style'],
        'blockquote' => [], 'a' => ['href'],
        'div' => ['style'],
        'table' => [], 'thead' => [], 'tbody' => [], 'tr' => [], 'th' => [], 'td' => [],
    ];

    /** Supprimés avec leur contenu */
    private const DROP = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'textarea', 'select', 'svg', 'math', 'noscript', 'template', 'link', 'meta', 'head', 'title'];

    private const CSS = ['color', 'background-color', 'text-align'];

    public static function isHtml(string $text): bool
    {
        return (bool) preg_match('/<\s*(p|br|h[1-6]|strong|b|em|i|u|ul|ol|li|span|div|a|blockquote)\b/i', $text);
    }

    /** Texte simple (ancien format) : paragraphes et retours à la ligne. */
    public static function fromPlainText(string $text): string
    {
        $blocks = preg_split("/\R{2,}/u", trim($text)) ?: [];

        return implode('', array_map(
            fn ($b) => '<p>'.preg_replace('/\R/u', '<br>', htmlspecialchars(trim($b), ENT_QUOTES | ENT_HTML5, 'UTF-8')).'</p>',
            array_filter($blocks, fn ($b) => trim($b) !== ''),
        ));
    }

    public static function clean(string $html): string
    {
        if (! self::isHtml($html)) {
            return self::fromPlainText($html);
        }

        $doc = new DOMDocument('1.0', 'UTF-8');
        $previous = libxml_use_internal_errors(true);
        $doc->loadHTML('<?xml encoding="UTF-8"><div id="__root">'.$html.'</div>', LIBXML_HTML_NOIMPLIED | LIBXML_HTML_NODEFDTD | LIBXML_NONET);
        libxml_clear_errors();
        libxml_use_internal_errors($previous);

        $root = $doc->getElementById('__root');
        if (! $root) {
            return self::fromPlainText(strip_tags($html));
        }

        self::walk($root);

        $out = '';
        foreach ($root->childNodes as $child) {
            $out .= $doc->saveHTML($child);
        }

        return trim($out);
    }

    private static function walk(DOMNode $node): void
    {
        // Copie : la liste change pendant le parcours
        foreach (iterator_to_array($node->childNodes) as $child) {
            if ($child->nodeType === XML_COMMENT_NODE || $child->nodeType === XML_PI_NODE || $child->nodeType === XML_CDATA_SECTION_NODE) {
                $node->removeChild($child);

                continue;
            }
            if (! $child instanceof DOMElement) {
                continue;
            }

            $tag = strtolower($child->tagName);

            if (in_array($tag, self::DROP, true)) {
                $node->removeChild($child);

                continue;
            }

            self::walk($child);

            if (! array_key_exists($tag, self::TAGS)) {
                // Balise inconnue (h1, img, section…) : on garde son texte, sans la balise
                if ($tag === 'h1') {
                    self::rename($child, 'h2');

                    continue;
                }
                while ($child->firstChild) {
                    $node->insertBefore($child->firstChild, $child);
                }
                $node->removeChild($child);

                continue;
            }

            self::cleanAttributes($child, self::TAGS[$tag]);
        }
    }

    private static function cleanAttributes(DOMElement $el, array $allowed): void
    {
        foreach (iterator_to_array($el->attributes) as $attr) {
            $name = strtolower($attr->name);
            if (! in_array($name, $allowed, true)) {
                $el->removeAttribute($attr->name);

                continue;
            }

            if ($name === 'style') {
                $style = self::cleanStyle($attr->value);
                $style === '' ? $el->removeAttribute('style') : $el->setAttribute('style', $style);
            } elseif ($name === 'color') {
                self::safeColor($attr->value) ? null : $el->removeAttribute('color');
            } elseif ($name === 'href') {
                $href = trim($attr->value);
                if (! preg_match('#^(https?://|mailto:|tel:|/(?!/)|\#)#i', $href)) {
                    $el->removeAttribute('href');
                } else {
                    $el->setAttribute('href', $href);
                    if (preg_match('#^https?://#i', $href)) {
                        $el->setAttribute('target', '_blank');
                        $el->setAttribute('rel', 'noopener noreferrer nofollow');
                    }
                }
            }
        }
    }

    private static function cleanStyle(string $style): string
    {
        $kept = [];
        foreach (explode(';', $style) as $rule) {
            [$prop, $value] = array_pad(array_map('trim', explode(':', $rule, 2)), 2, '');
            $prop = strtolower($prop);
            if (! in_array($prop, self::CSS, true) || $value === '') {
                continue;
            }
            if ($prop === 'text-align') {
                if (in_array(strtolower($value), ['left', 'right', 'center', 'justify'], true)) {
                    $kept[] = 'text-align: '.strtolower($value);
                }
            } elseif (self::safeColor($value)) {
                $kept[] = "{$prop}: {$value}";
            }
        }

        return implode('; ', $kept);
    }

    private static function safeColor(string $value): bool
    {
        $value = trim($value);

        return (bool) (preg_match('/^#[0-9a-f]{3,8}$/i', $value)
            || preg_match('/^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*(,\s*(0|1|0?\.\d+)\s*)?\)$/i', $value)
            || preg_match('/^[a-z]{3,20}$/i', $value));
    }

    private static function rename(DOMElement $el, string $tag): void
    {
        $new = $el->ownerDocument->createElement($tag);
        while ($el->firstChild) {
            $new->appendChild($el->firstChild);
        }
        $el->parentNode->replaceChild($new, $el);
    }
}
