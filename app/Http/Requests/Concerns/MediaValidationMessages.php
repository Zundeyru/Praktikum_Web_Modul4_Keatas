<?php

namespace App\Http\Requests\Concerns;

// [Modul 6] Pesan validasi media berbahasa Indonesia.
// Dipakai bersama oleh StoreMediaRequest dan UpdateMediaRequest.
// :Attribute = nama field dengan huruf depan kapital, contoh "Tahun rilis wajib diisi."
trait MediaValidationMessages
{
    public function messages(): array
    {
        return [
            // Aturan umum
            'required'    => ':Attribute wajib diisi.',
            'required_if' => ':Attribute wajib diisi untuk jenis :value.',
            'string'      => ':Attribute harus berupa teks.',
            'integer'     => ':Attribute harus berupa bilangan bulat.',
            'numeric'     => ':Attribute harus berupa angka.',
            'boolean'     => ':Attribute harus bernilai 1 (ya) atau 0 (tidak).',
            'array'       => ':Attribute harus berupa daftar.',
            'max.string'  => ':Attribute maksimal :max karakter.',
            'max.numeric' => ':Attribute maksimal :max.',
            'min.numeric' => ':Attribute minimal :min.',

            // Aturan khusus field tertentu
            'title.unique'   => 'Media dengan judul dan jenis yang sama sudah ada di library.',
            'type.in'        => 'Jenis media harus: anime, drama, manga, atau light_novel.',
            'rating.between' => 'Rating harus angka 0 sampai 10.',

            // Upload cover
            'cover.image'    => 'Cover harus berupa gambar.',
            'cover.mimes'    => 'Cover harus berformat jpg, jpeg, png, atau webp.',
            'cover.max'      => 'Ukuran cover maksimal 2 MB.',
            'cover.uploaded' => 'Cover gagal diunggah, ukurannya melebihi batas upload server.',
        ];
    }

    // Nama field yang mudah dibaca untuk menggantikan :attribute
    public function attributes(): array
    {
        return [
            'title'               => 'judul',
            'type'                => 'jenis media',
            'release_year'        => 'tahun rilis',
            'rating'              => 'rating',
            'genres'              => 'genre',
            'genres.*'            => 'genre',
            'episodes'            => 'jumlah episode',
            'minutes_per_episode' => 'durasi per episode (menit)',
            'studio'              => 'studio',
            'country'             => 'negara',
            'author'              => 'penulis',
            'chapters'            => 'jumlah chapter',
            'is_ongoing'          => 'status ongoing',
            'volumes'             => 'jumlah volume',
            'cover'               => 'cover',
        ];
    }
}
