<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Emits Cloudflare-aware Cache-Control / CDN-Cache-Control headers for
 * read-only public catalog API endpoints and explicitly prevents caching
 * for live pulse checks or cookie-bearing responses.
 */
class CloudflareEdgeCache
{
    public function handle(
        Request $request,
        Closure $next,
        int|string $browserTtl = 60,
        int|string $edgeTtl = 300,
        int|string $staleTtl = 600
    ): Response {
        $response = $next($request);

        if (! in_array($request->getMethod(), ['GET', 'HEAD'], true) || $response->getStatusCode() !== 200) {
            return $response;
        }

        $maxAge = max(0, (int) $browserTtl);
        $sMaxAge = max(0, (int) $edgeTtl);
        $staleAge = max(0, (int) $staleTtl);

        if (($maxAge === 0 && $sMaxAge === 0) || $response->headers->getCookies() !== []) {
            $response->headers->set('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0');
            $response->headers->set('CDN-Cache-Control', 'no-store');
            $response->headers->set('Cloudflare-CDN-Cache-Control', 'no-store');

            return $response;
        }

        $edgeDirective = "public, max-age={$sMaxAge}, stale-while-revalidate={$staleAge}";
        $response->headers->remove('Pragma');
        $response->headers->set(
            'Cache-Control',
            "public, max-age={$maxAge}, s-maxage={$sMaxAge}, stale-while-revalidate={$staleAge}"
        );
        $response->headers->set('CDN-Cache-Control', $edgeDirective);
        $response->headers->set('Cloudflare-CDN-Cache-Control', $edgeDirective);

        $existingVary = array_filter(array_map('trim', explode(',', (string) $response->headers->get('Vary', ''))));
        $vary = array_unique([...$existingVary, 'Accept-Encoding', 'Origin']);
        $response->headers->set('Vary', implode(', ', $vary));

        return $response;
    }
}
