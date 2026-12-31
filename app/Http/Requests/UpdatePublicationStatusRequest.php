<?php

namespace App\Http\Requests;

use App\Models\Media;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

// [Status Publikasi] Hanya menerima draft atau published
class UpdatePublicationStatusRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true; // role dicek middleware, kepemilikan dicek controller
    }

    public function rules(): array
    {
        return [
            'publication_status' => ['required', 'string', Rule::in(Media::PUBLICATION_STATUSES)],
        ];
    }

    public function messages(): array
    {
        return [
            'publication_status.required' => 'Status publikasi wajib diisi.',
            'publication_status.string'   => 'Status publikasi harus berupa teks.',
            'publication_status.in'       => 'Status publikasi harus: draft atau published.',
        ];
    }
}
