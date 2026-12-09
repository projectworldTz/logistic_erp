<?php

namespace App\Support\Rbac;

use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Str;
use Spatie\Permission\PermissionRegistrar;

/**
 * Spatie's default registrar stores every tenant's roles under ONE cache key, so
 * each request unserialises all tenants' permissions. With ~90 tenants that was
 * ~240 MB and ~18 s per request, and it grows with every new tenant.
 *
 * This keeps the same behaviour but scopes the cache to the active team: each
 * tenant loads only its own roles, under its own key. Invalidation bumps one
 * shared version token, so every tenant's cached copy goes stale at once without
 * having to enumerate them. Role scoping matches Spatie's own rule: a role
 * belongs to a team when its tenant_id equals the team or is null.
 */
class TenantScopedPermissionRegistrar extends PermissionRegistrar
{
    private const VERSION_KEY = 'spatie.permission.cache.version';

    public function initializeCache(): void
    {
        parent::initializeCache();

        $this->cacheKey = $this->teamCacheKey();
    }

    public function setPermissionsTeamId($id): void
    {
        $previous = $this->getPermissionsTeamId();

        parent::setPermissionsTeamId($id);

        if ($previous !== $this->getPermissionsTeamId()) {
            $this->permissions = null;
        }

        $this->cacheKey = $this->teamCacheKey();
    }

    public function forgetCachedPermissions()
    {
        $this->permissions = null;
        $this->forgetWildcardPermissionIndex();

        // A new version token makes every team's cached entry unreachable.
        $this->cache->forever(self::VERSION_KEY, Str::random(16));
        $this->cacheKey = $this->teamCacheKey();

        return true;
    }

    protected function getPermissionsWithRoles(): Collection
    {
        $teamId = $this->getPermissionsTeamId();

        return $this->permissionClass::select()->with([
            'roles' => function ($query) use ($teamId) {
                if (! $this->teams) {
                    return;
                }

                $teamField = config('permission.table_names.roles').'.'.$this->teamsKey;

                $query->where(fn ($q) => $q->whereNull($teamField)->orWhere($teamField, $teamId));
            },
        ])->get();
    }

    private function teamCacheKey(): string
    {
        $version = $this->cache->rememberForever(self::VERSION_KEY, fn () => Str::random(16));
        $team = $this->getPermissionsTeamId() ?? 'none';

        return config('permission.cache.key').'.v'.$version.'.team.'.$team;
    }
}
