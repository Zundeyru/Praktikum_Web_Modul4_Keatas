<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\UploadedFile;
use Symfony\Component\HttpFoundation\Response;

// [Modul 5] PHP < 8.4 hanya membaca form-data pada POST. Middleware ini membaca
// form-data pada PATCH/PUT, supaya cover bisa diganti tanpa trik _method.
class ParseMultipartPatch
{
    public function handle(Request $request, Closure $next): Response
    {
        $contentType = (string) $request->header('Content-Type');

        if (! in_array($request->getRealMethod(), ['PATCH', 'PUT'], true)
            || ! str_starts_with($contentType, 'multipart/form-data')
            || ! preg_match('/boundary="?([^";]+)"?/', $contentType, $match)) {
            return $next($request);
        }

        $fields = [];
        $tempFiles = [];

        // Setiap bagian form-data dipisahkan oleh "boundary"
        foreach (explode("\r\n--" . $match[1], "\r\n" . $request->getContent()) as $part) {
            if (! str_contains($part, "\r\n\r\n")) {
                continue;
            }

            [$headers, $body] = explode("\r\n\r\n", $part, 2);

            if (! preg_match('/\bname="([^"]*)"/', $headers, $name)) {
                continue;
            }

            // Bagian tanpa filename = field teks biasa
            if (! preg_match('/\bfilename="([^"]*)"/', $headers, $filename)) {
                $fields[] = urlencode($name[1]) . '=' . urlencode(trim($body));

                continue;
            }

            if ($filename[1] === '') {
                continue;
            }

            // Bagian file: tulis ke file sementara, lalu bungkus jadi UploadedFile
            $path = tempnam(sys_get_temp_dir(), 'patch');
            file_put_contents($path, $body);
            $tempFiles[] = $path;

            // Argumen terakhir true: file ini tidak datang dari mekanisme upload bawaan PHP
            $request->files->set($name[1], new UploadedFile($path, $filename[1], null, null, true));
        }

        // parse_str menangani nama array seperti genres[]
        parse_str(implode('&', $fields), $data);
        $request->request->add($data);

        try {
            return $next($request);
        } finally {
            // File yang sudah dipindahkan ke storage tidak ada lagi di sini
            foreach ($tempFiles as $path) {
                if (is_file($path)) {
                    unlink($path);
                }
            }
        }
    }
}
