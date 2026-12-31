<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
// [Modul 5] Authenticatable + JWTSubject
use Illuminate\Foundation\Auth\User as Authenticatable;
use PHPOpenSourceSaver\JWTAuth\Contracts\JWTSubject;

class User extends Authenticatable implements JWTSubject
{
    // [Modul 5] 'role' sengaja TIDAK masuk fillable (mencegah mass-assignment privilege escalation)
    protected $fillable = ['username', 'email', 'password'];

    // [Modul 5]
    protected $hidden = ['password'];

    // [Modul 5]
    protected function casts(): array
    {
        return [
            'password' => 'hashed',
        ];
    }

    // [Modul 5] Identitas yang disimpan di klaim "sub" token
    public function getJWTIdentifier()
    {
        return $this->getKey();
    }

    // [Modul 5] Klaim tambahan di dalam token
    public function getJWTCustomClaims(): array
    {
        return ['role' => $this->role];
    }

    // [Status Publikasi]
    public function isAdmin(): bool
    {
        return $this->role === 'admin';
    }

    // [Modul 5] Media yang dibuat oleh creator ini
    public function createdMedia(): HasMany
    {
        return $this->hasMany(Media::class, 'creator_id');
    }

    // RELASI many-to-many: dulu array $collection berisi CollectionItem
    // [Status Publikasi] Media yang kembali menjadi draft disembunyikan. Progresnya tetap
    // tersimpan dan muncul lagi setelah media dipublikasikan ulang.
    public function collection(): BelongsToMany
    {
        return $this->belongsToMany(Media::class, 'collections')
            ->published()
            ->withPivot('progress')
            ->withTimestamps();
    }

    // User::hasInCollection()
    public function hasInCollection(Media $media): bool
    {
        return $this->collection()->where('media.id', $media->id)->exists();
    }

    // Ambil satu media dari koleksi beserta progress-nya
    public function findInCollection(Media $media): ?Media
    {
        return $this->collection()->where('media.id', $media->id)->first();
    }
}
