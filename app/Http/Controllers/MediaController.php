<?php

namespace App\Http\Controllers;

use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\Request;

// [Modul 5] Hanya endpoint publik (index & show). store/update/destroy pindah ke CreatorStudioController.
class MediaController extends Controller
{
    public function index(Request $request)
    {
        $media = Media::query()
            ->published() // [Status Publikasi] draft tidak tampil di katalog
            ->with('creator') // [Modul 5]
            ->when($request->filled('search'), fn ($q) => $q->where('title', 'like', '%' . $request->search . '%'))
            ->when($request->filled('type'), fn ($q) => $q->where('type', $request->type))
            ->when(
                $request->input('sort') === 'top',
                fn ($q) => $q->orderByDesc('rating'),
                fn ($q) => $q->orderBy('id')
            )
            ->when($request->filled('limit'), fn ($q) => $q->limit((int) $request->limit))
            ->get();

        return MediaResource::collection($media);
    }

    // [Status Publikasi] draft dibalas 404 oleh middleware 'published' (lihat routes/api.php)
    public function show(Media $media)
    {
        return new MediaResource($media->load('users', 'creator')); // [Modul 5] + creator
    }
}
