<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\Storage;

class Media extends Model
{
    protected $table = 'media';

    public const TYPES = ['anime', 'drama', 'manga', 'light_novel'];

    // [Status Publikasi]
    public const STATUS_DRAFT = 'draft';
    public const STATUS_PUBLISHED = 'published';
    public const PUBLICATION_STATUSES = [self::STATUS_DRAFT, self::STATUS_PUBLISHED];

    // [Status Publikasi] Konten baru selalu draft. Kolom ini sengaja TIDAK masuk fillable,
    // jadi status dari request tambah/edit diabaikan (hanya berubah lewat endpoint status).
    protected $attributes = [
        'publication_status' => self::STATUS_DRAFT,
    ];

    protected $fillable = [
        'title', 'type', 'release_year', 'rating', 'genres',
        'episodes', 'minutes_per_episode', 'studio', 'country',
        'author', 'chapters', 'is_ongoing', 'volumes',
        'creator_id', 'cover_path', // [Modul 5]
    ];

    protected function casts(): array
    {
        return [
            'genres'     => 'array',
            'rating'     => 'float',
            'is_ongoing' => 'boolean',
        ];
    }

    // Default dari constructor Anime (24 menit) dan Drama (60 menit)
    protected static function booted(): void
    {
        static::saving(function (Media $media) {
            if ($media->isVideo() && empty($media->minutes_per_episode)) {
                $media->minutes_per_episode = $media->type === 'anime' ? 24 : 60;
            }
        });
    }

    // RELASI many-to-many: pengguna yang mengoleksi media ini
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'collections')
            ->withPivot('progress')
            ->withTimestamps();
    }

    // [Modul 5] Creator pemilik media ini
    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'creator_id');
    }

    // [Status Publikasi] Media::published() = hanya yang boleh dilihat pengguna
    public function scopePublished(Builder $query): void
    {
        $query->where($this->qualifyColumn('publication_status'), self::STATUS_PUBLISHED);
    }

    public function isPublished(): bool
    {
        return $this->publication_status === self::STATUS_PUBLISHED;
    }

    // [Modul 5] URL publik cover (null kalau belum ada)
    public function getCoverUrl(): ?string
    {
        return $this->cover_path ? Storage::disk('public')->url($this->cover_path) : null;
    }

    // ===== Method yang dipindahkan dari Modul 3 =====

    public function isVideo(): bool
    {
        return in_array($this->type, ['anime', 'drama'], true);
    }

    // Media::getType()
    public function getTypeLabel(): string
    {
        return match ($this->type) {
            'anime'       => 'Anime',
            'drama'       => 'Drama',
            'manga'       => 'Manga',
            'light_novel' => 'Light Novel',
            default       => (string) $this->type,
        };
    }

    // VideoMedia::getTotalUnits() / ReadingMedia::getTotalUnits()
    public function getTotalUnits(): int
    {
        return (int) ($this->isVideo() ? $this->episodes : $this->chapters);
    }

    // getUnitLabel()
    public function getUnitLabel(): string
    {
        return $this->isVideo() ? 'episode' : 'chapter';
    }

    // getActionVerb()
    public function getActionVerb(): string
    {
        return $this->isVideo() ? 'Tonton' : 'Baca';
    }

    // VideoMedia::getTotalDurationHours()
    public function getTotalDurationHours(): ?float
    {
        if (! $this->isVideo()) {
            return null;
        }

        return round(($this->episodes * $this->minutes_per_episode) / 60, 1);
    }
}
