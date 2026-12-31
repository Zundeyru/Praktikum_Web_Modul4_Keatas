<?php

namespace Tests\Feature;

use App\Models\Media;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class PublicationStatusTest extends TestCase
{
    use RefreshDatabase;

    private function makeUser(string $role, string $name): User
    {
        $user = User::create(['username' => $name, 'email' => "$name@test.id", 'password' => 'password123']);
        $user->forceFill(['role' => $role])->save();

        return $user;
    }

    private function makeMedia(User $creator, string $status = 'draft', string $title = 'Uji'): Media
    {
        $media = new Media($this->payload($title) + ['creator_id' => $creator->id]);
        $media->publication_status = $status;
        $media->save();

        return $media;
    }

    private function payload(string $title = 'Uji'): array
    {
        return ['title' => $title, 'type' => 'anime', 'release_year' => 2024, 'rating' => 8, 'episodes' => 12, 'studio' => 'S'];
    }

    public function test_konten_baru_selalu_draft_walau_request_mengirim_published(): void
    {
        $creator = $this->makeUser('creator', 'c1');

        $id = $this->actingAs($creator, 'api')
            ->postJson('/api/creator/media', $this->payload() + ['publication_status' => 'published'])
            ->assertCreated()
            ->assertJsonPath('data.publication_status', 'draft')
            ->json('data.id');

        $this->assertDatabaseHas('media', ['id' => $id, 'publication_status' => 'draft']);

        // Edit biasa juga tidak bisa mengubah status
        $this->patchJson("/api/creator/media/$id", ['rating' => 9, 'publication_status' => 'published'])
            ->assertOk()
            ->assertJsonPath('data.rating', 9)
            ->assertJsonPath('data.publication_status', 'draft');
    }

    public function test_draft_tersimpan_di_studio_tetapi_tidak_di_katalog(): void
    {
        $creator = $this->makeUser('creator', 'c1');
        $draft = $this->makeMedia($creator, 'draft', 'Draft');
        $published = $this->makeMedia($creator, 'published', 'Terbit');

        $this->getJson('/api/media')->assertOk()->assertJsonCount(1, 'data')->assertJsonPath('data.0.id', $published->id);
        $this->getJson('/api/media?search=Draft')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/media/{$draft->id}")->assertNotFound();
        $this->getJson("/api/media/{$published->id}")->assertOk();

        $this->actingAs($creator, 'api')->getJson('/api/creator/media')
            ->assertOk()
            ->assertJsonCount(2, 'data')
            ->assertJsonPath('data.0.publication_status', 'draft')
            ->assertJsonPath('data.1.publication_status', 'published');
        $this->getJson("/api/creator/media/{$draft->id}")->assertOk();
    }

    public function test_creator_bisa_publish_lalu_kembali_ke_draft(): void
    {
        $creator = $this->makeUser('creator', 'c1');
        $media = $this->makeMedia($creator);

        $this->actingAs($creator, 'api');
        $this->patchJson("/api/creator/media/{$media->id}/status", ['publication_status' => 'published'])
            ->assertOk()->assertJsonPath('data.publication_status', 'published');
        $this->getJson("/api/media/{$media->id}")->assertOk();

        $this->patchJson("/api/creator/media/{$media->id}/status", ['publication_status' => 'draft'])
            ->assertOk()->assertJsonPath('data.publication_status', 'draft');
        $this->getJson("/api/media/{$media->id}")->assertNotFound();
    }

    public static function invalidStatuses(): array
    {
        return [['archived'], ['Published'], ['publised'], [''], [null], [1], [['published']]];
    }

    #[DataProvider('invalidStatuses')]
    public function test_status_selain_draft_dan_published_ditolak(mixed $status): void
    {
        $creator = $this->makeUser('creator', 'c1');
        $media = $this->makeMedia($creator);

        $this->actingAs($creator, 'api')
            ->patchJson("/api/creator/media/{$media->id}/status", ['publication_status' => $status])
            ->assertUnprocessable()->assertJsonValidationErrors('publication_status');
        $this->assertSame('draft', $media->fresh()->publication_status);
    }

    public function test_tamu_user_dan_creator_lain_tidak_bisa_mengubah_status(): void
    {
        $media = $this->makeMedia($this->makeUser('creator', 'c1'));
        $url = "/api/creator/media/{$media->id}/status";
        $body = ['publication_status' => 'published'];

        $this->patchJson($url, $body)->assertUnauthorized();
        $this->actingAs($this->makeUser('user', 'u1'), 'api')->patchJson($url, $body)->assertForbidden();
        $this->actingAs($this->makeUser('creator', 'c2'), 'api')->patchJson($url, $body)->assertForbidden();
        $this->assertSame('draft', $media->fresh()->publication_status);
    }

    public function test_admin_bisa_melihat_dan_mengatur_status_tetapi_tidak_crud(): void
    {
        $media = $this->makeMedia($this->makeUser('creator', 'c1'));

        $this->actingAs($this->makeUser('admin', 'a1'), 'api');
        $this->getJson('/api/creator/media')->assertOk()->assertJsonCount(1, 'data');
        $this->getJson("/api/creator/media/{$media->id}")->assertOk();
        $this->patchJson("/api/creator/media/{$media->id}/status", ['publication_status' => 'published'])->assertOk();

        $this->postJson('/api/creator/media', $this->payload('Baru'))->assertForbidden();
        $this->patchJson("/api/creator/media/{$media->id}", ['rating' => 1])->assertForbidden();
        $this->deleteJson("/api/creator/media/{$media->id}")->assertForbidden();
    }

    public function test_draft_tidak_bocor_lewat_koleksi_dan_progres_tetap_tersimpan(): void
    {
        $media = $this->makeMedia($this->makeUser('creator', 'c1'));
        $user = $this->makeUser('user', 'u1');
        $this->actingAs($user, 'api');

        $this->postJson('/api/collection', ['media_id' => $media->id])->assertUnprocessable();

        $media->forceFill(['publication_status' => 'published'])->save();
        $this->postJson('/api/collection', ['media_id' => $media->id])->assertCreated();
        $this->patchJson("/api/collection/{$media->id}", ['progress' => 5])->assertOk();

        $media->forceFill(['publication_status' => 'draft'])->save();
        $this->getJson('/api/collection')->assertOk()->assertJsonCount(0, 'data');
        $this->getJson("/api/users/{$user->id}")->assertOk()->assertJsonCount(0, 'data.collection');
        $this->patchJson("/api/collection/{$media->id}", ['progress' => 999])->assertNotFound();
        $this->deleteJson("/api/collection/{$media->id}")->assertNotFound();

        $media->forceFill(['publication_status' => 'published'])->save();
        // fresh(): request sungguhan selalu memuat user baru, tanpa cache relasi dari request sebelumnya
        $this->actingAs($user->fresh(), 'api')->getJson('/api/collection')->assertOk()->assertJsonPath('data.0.progress', 5);
    }
}
