import { createClient } from 'npm:@supabase/supabase-js@2.49.8';

const url = Deno.env.get('SUPABASE_URL')!;
const secret = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const canonicalOrigin = 'https://megaprimeimportaciones.com';
const allowedOrigins = new Set([
  canonicalOrigin,
  'https://www.megaprimeimportaciones.com',
]);
const siteBase = canonicalOrigin;

const service = createClient(url, secret, {
  auth: { persistSession: false },
});

Deno.serve(async (req) => {
  const headers = {
    'Access-Control-Allow-Origin': allowedOrigins.has(req.headers.get('origin') || '') ? (req.headers.get('origin') || canonicalOrigin) : 'null',
    'Vary': 'Origin',
    'Access-Control-Allow-Headers': 'authorization,apikey,content-type',
    'Access-Control-Allow-Methods': 'POST,OPTIONS',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { headers });
  }

  try {
    if (
      req.method !== 'POST' ||
      !allowedOrigins.has(req.headers.get('origin') || '')
    ) {
      throw Error('Solicitud no permitida');
    }

    const token = (req.headers.get('authorization') || '')
      .replace(/^Bearer /, '');

    const scoped = createClient(
      url,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      {
        global: {
          headers: { Authorization: 'Bearer ' + token },
        },
        auth: { persistSession: false },
      },
    );

    const {
      data: { user },
      error,
    } = await service.auth.getUser(token);

    if (error || !user) {
      throw Error('Sesión inválida');
    }

    const {
      data: role,
      error: roleError,
    } = await scoped.rpc('staff_role');

    if (roleError || role !== 'owner') {
      throw Error('Solo propietario');
    }

    const b = await req.json();
    let result: unknown = { ok: true };

    const permissionKeys = [
      'edit_content',
      'upload_media',
      'manage_posts',
      'manage_videos',
      'manage_chatbot',
      'manage_inbox',
      'use_calculator',
      'manage_visibility',
    ];

    const permissions = (v: any) => {
      if (v?.manage_visibility === true) {
        throw Error(
          'La visibilidad pública está reservada al administrador',
        );
      }

      if (
        !v ||
        typeof v !== 'object' ||
        Array.isArray(v) ||
        Object.entries(v).some(
          ([k, x]) =>
            !permissionKeys.includes(k) ||
            typeof x !== 'boolean',
        )
      ) {
        throw Error('Permisos inválidos');
      }

      return v;
    };

    const password = (v: any, confirmation: any) => {
      if (
        typeof v !== 'string' ||
        v.length < 16 ||
        v.length > 128 ||
        v !== confirmation
      ) {
        throw Error(
          'La contraseña debe tener 16 a 128 caracteres y coincidir con su confirmación',
        );
      }

      return v;
    };

    const check = (r: any) => {
      if (r.error) throw r.error;
      return r.data;
    };

    if (b.action === 'create') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) {
        throw Error('Correo inválido');
      }

      const name = String(b.display_name || '')
        .trim()
        .slice(0, 120);

      const caps = permissions(b.permissions || {});

      const created = check(
        await service.auth.admin.createUser({
          email: b.email.trim(),
          password: password(b.password, b.password_confirmation),
          email_confirm: true,
          user_metadata: { display_name: name },
        }),
      );

      const membership = await service.from('members').insert({
        id: created.user.id,
        email: b.email.trim(),
        role: 'editor',
        display_name: name,
        permissions: caps,
      });

      if (membership.error) {
        await service.auth.admin.deleteUser(created.user.id);
        throw Error('No se pudo completar la creación del integrante');
      }
    } else if (b.action === 'invite') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(b.email)) {
        throw Error('Correo inválido');
      }

      const caps = permissions(b.permissions || {});

      const d = check(
        await service.auth.admin.inviteUserByEmail(b.email, {
          redirectTo: siteBase + '/panel.html',
        }),
      );

      check(
        await service.from('members').insert({
          id: d.user.id,
          email: b.email,
          role: 'editor',
          display_name: String(b.display_name || '')
            .trim()
            .slice(0, 120),
          permissions: caps,
        }),
      );
    } else if (b.action === 'sessions') {
      result = check(await service.rpc('owner_sessions'));
    } else if (b.action === 'revoke-session') {
      const rows = check(await service.rpc('owner_sessions'));
      const s = rows.find((x: any) => x.id === b.id);

      if (!s) throw Error('Sesión inexistente');

      check(
        await service.from('blocked_sessions').upsert({
          id: s.id,
          user_id: s.user_id,
        }),
      );
    } else {
      if (b.id === user.id) {
        throw Error('No puedes bloquear ni borrar al propietario conectado');
      }

      const target = check(
        await service
          .from('members')
          .select('*')
          .eq('id', b.id)
          .single(),
      );

      if (target.role === 'owner') {
        throw Error(
          'La cuenta propietaria solo se recupera desde el entorno privado',
        );
      }

      if (b.action === 'update') {
        const changes: any = {};

        if (b.permissions !== undefined) {
          changes.permissions = permissions(b.permissions);
        }

        if (typeof b.display_name === 'string') {
          changes.display_name = b.display_name.trim().slice(0, 120);
        }

        if (typeof b.active === 'boolean') {
          changes.active = b.active;
          changes.revoked_before = new Date().toISOString();
        }

        if (b.email) {
          check(
            await service.auth.admin.updateUserById(b.id, {
              email: b.email,
            }),
          );

          changes.email = b.email;
        }

        check(
          await service
            .from('members')
            .update(changes)
            .eq('id', b.id),
        );
      } else if (b.action === 'set-password') {
        check(
          await service.auth.admin.updateUserById(b.id, {
            password: password(b.password, b.password_confirmation),
          }),
        );

        check(
          await service
            .from('members')
            .update({
              revoked_before: new Date().toISOString(),
            })
            .eq('id', b.id),
        );
      } else if (b.action === 'revoke') {
        check(
          await service
            .from('members')
            .update({
              revoked_before: new Date().toISOString(),
            })
            .eq('id', b.id),
        );
      } else if (b.action === 'delete') {
        check(await service.auth.admin.deleteUser(b.id));
      } else if (b.action === 'reset') {
        throw Error(
          'Asigna una nueva contraseña al integrante desde el administrador',
        );
      } else {
        throw Error('Operación inválida');
      }
    }

    return new Response(JSON.stringify(result), { headers });
  } catch (e) {
    console.error('Operación administrativa rechazada');

    return new Response(
      JSON.stringify({
        error: e instanceof Error ? e.message : 'Error',
      }),
      { status: 400, headers },
    );
  }
});