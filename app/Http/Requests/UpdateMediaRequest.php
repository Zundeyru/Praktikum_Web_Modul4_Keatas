<?php

namespace App\Http\Requests;

use App\Http\Requests\Concerns\MediaValidationMessages;
use App\Models\Media;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateMediaRequest extends FormRequest
{
    // [Modul 6] messages() dan attributes() berbahasa Indonesia ada di trait ini
    use MediaValidationMessages;

    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        $media = $this->route('media');
        $type = $this->input('type', $media->type);

        return [
            'title' => [
                'sometimes', 'required', 'string', 'max:255',
                Rule::unique('media', 'title')->where('type', $type)->ignore($media->id),
            ],
            'type'                => ['sometimes', 'required', Rule::in(Media::TYPES)],
            'release_year'        => 'sometimes|required|integer|min:1000|max:3000',
            'rating'              => 'sometimes|required|numeric|between:0,10',
            'genres'              => 'sometimes|nullable|array',
            'genres.*'            => 'string|max:50',
            'episodes'            => 'sometimes|nullable|integer|min:1',
            'minutes_per_episode' => 'sometimes|nullable|integer|min:1',
            'studio'              => 'sometimes|nullable|string|max:100',
            'country'             => 'sometimes|nullable|string|max:100',
            'author'              => 'sometimes|nullable|string|max:100',
            'chapters'            => 'sometimes|nullable|integer|min:1',
            'is_ongoing'          => 'sometimes|nullable|boolean',
            'volumes'             => 'sometimes|nullable|integer|min:1',

            // [Modul 5] Upload cover (maks 2 MB)
            'cover'               => 'sometimes|image|mimes:jpg,jpeg,png,webp|max:2048',
        ];
    }
}
