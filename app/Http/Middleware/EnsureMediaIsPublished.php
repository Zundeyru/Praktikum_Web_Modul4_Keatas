<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Exception\NotFoundHttpException;

// [Status Publikasi] Untuk route pengguna yang memakai {media}: draft dianggap tidak ada (404)
class EnsureMediaIsPublished
{
    public function handle(Request $request, Closure $next): Response
    {
        $media = $request->route('media');

        if ($media && ! $media->isPublished()) {
            throw new NotFoundHttpException();
        }

        return $next($request);
    }
}
