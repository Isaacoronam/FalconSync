# Infraestructura de despliegue

Configuración de producción de FalconSync. No se declara desplegada hasta validarla en el
servidor institucional.

| Carpeta | Contenido |
|---|---|
| [`env/`](env/) | Variables de producción sin secretos. |
| [`nginx/`](nginx/) | Proxy inverso, TLS, estáticos y cabeceras. |
| [`pm2/`](pm2/) | Procesos de API y bot. |
| [`deploy/`](deploy/) | Script de actualización y recarga. |

## Orden de uso

1. Copiar `env/production.env.example` a `projects/backend/.env` en el servidor y completar
   los secretos. No versionar el `.env`.
2. Copiar `nginx/falconsync.conf` a `/etc/nginx/sites-available/` y enlazarlo en
   `sites-enabled/`. Ajustar dominio y certificados cuando el profesor apruebe el cambio.
3. Ejecutar `nginx -t` y recargar Nginx.
4. Ejecutar `deploy/deploy.sh` o, manualmente, `pm2 startOrReload pm2/ecosystem.config.cjs`.
5. Verificar `GET /api/health` y abrir la SPA.

## Validación local

```bash
node -e "require('./infra-docs/infra/pm2/ecosystem.config.cjs')"
bash -n infra-docs/infra/deploy/deploy.sh
```

`nginx -t` y `pm2 startOrReload` solo se ejecutan en el servidor. El dominio
`falconsync.atd-latam.com` y la base `db_prj14_falconsync` están pendientes de aprobación.
