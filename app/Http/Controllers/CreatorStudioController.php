<?php

namespace App\Http\Controllers;

use App\Http\Requests\StoreMediaRequest;
use App\Http\Requests\UpdateMediaRequest;
use App\Http\Requests\UpdatePublicationStatusRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Support\Facades\Storage;

// [Modul 5] Creator Studio: CRUD media + upload cover (role creator).
// [Status Publikasi] Admin boleh melihat semua media dan mengubah statusnya (lihat routes/api.php).
class CreatorStudioController extends Controller
{
    // Daftar media milik creator yang sedang login, draft maupun published. Admin melihat semua media.
    public function index()
    {
        $user = auth('api')->user();
        $query = $user->isAdmin() ? Media::query() : $user->createdMedia();
        $media = $query->with('creator')->orderBy('id')->get();

        return MediaResource::collection($media);
    }

    public function store(StoreMediaRequest $request)
    {
        $data = $request->safe()->except('cover');
        $data['creator_id'] = auth('api')->id();

        if ($request->hasFile('cover')) {
            $data['cover_path'] = $request->file('cover')->store('covers', 'public');
        }

        $media = Media::create($data)->load('creator');

        return (new MediaResource($media))
            ->additional(['message' => "{$media->getTypeLabel()} \"{$media->title}\" ditambahkan sebagai draft"])
            ->response()
            ->setStatusCode(201);
    }

    public function show(Media $media)
    {
        if ($denied = $this->denyIfNotOwnerOrAdmin($media)) {
            return $denied;
        }

        return new MediaResource($media->load('creator'));
    }

    public function update(UpdateMediaRequest $request, Media $media)
    {
        if ($denied = $this->denyIfNotOwner($media)) {
            return $denied;
        }

        $data = $request->safe()->except('cover');

        if ($request->hasFile('cover')) {
            // Hapus cover lama sebelum menyimpan yang baru
            if ($media->cover_path) {
                Storage::disk('public')->delete($media->cover_path);
            }
            $data['cover_path'] = $request->file('cover')->store('covers', 'public');
        }

        $media->update($data);

        return (new MediaResource($media->load('creator')))
            ->additional(['message' => 'Media berhasil diperbarui']);
    }

    // [Status Publikasi] Satu-satunya tempat status publikasi berubah
    public function updateStatus(UpdatePublicationStatusRequest $request, Media $media)
    {
        if ($denied = $this->denyIfNotOwnerOrAdmin($media)) {
            return $denied;
        }

        $media->publication_status = $request->validated('publication_status');
        $media->save();

        $message = $media->isPublished()
            ? "\"{$media->title}\" dipublikasikan dan tampil di katalog"
            : "\"{$media->title}\" disimpan sebagai draft dan tidak tampil di katalog";

        return (new MediaResource($media->load('creator')))->additional(['message' => $message]);
    }

    public function destroy(Media $media)
    {
        if ($denied = $this->denyIfNotOwner($media)) {
            return $denied;
        }

        if ($media->cover_path) {
            Storage::disk('public')->delete($media->cover_path);
        }

        $media->delete();

        return response()->json(['message' => "\"{$media->title}\" berhasil dihapus dari library"]);
    }

    // [Status Publikasi] Admin boleh melihat dan mengatur status media milik siapa pun
    private function denyIfNotOwnerOrAdmin(Media $media)
    {
        return auth('api')->user()->isAdmin() ? null : $this->denyIfNotOwner($media);
    }

    // Creator hanya boleh mengelola media miliknya sendiri
    private function denyIfNotOwner(Media $media)
    {
        if ($media->creator_id !== auth('api')->id()) {
            return response()->json([
                'message' => 'Forbidden. Media ini bukan milik Anda.',
            ], 403);
        }

        return null;
    }
}
