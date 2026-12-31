<?php

namespace App\Http\Requests;

use App\Models\Media;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class AddToCollectionRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            // [Status Publikasi] media draft dianggap tidak ada
            'media_id' => [
                'required', 'integer',
                Rule::exists('media', 'id')->where('publication_status', Media::STATUS_PUBLISHED),
            ],
        ];
    }

    public function messages(): array
    {
        return [
            'media_id.required' => 'media_id wajib diisi.',
            'media_id.exists'   => 'Media dengan ID tersebut tidak ditemukan.',
        ];
    }
}
