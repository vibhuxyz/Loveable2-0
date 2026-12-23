# nginx and HTTPS

nginx runs on the host (not in Docker) and serves both apps on ports 80 and 443.

## Add the API site

```bash
sudo tee /etc/nginx/sites-available/apiloveable >/dev/null <<'NGINX'
server {
    listen 80;
    listen [::]:80;
    server_name apiloveable.vibhuxyz.live;
    client_max_body_size 50m;

    location / {
        proxy_pass http://127.0.0.1:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $http_connection;
        proxy_buffering off;
        proxy_read_timeout 3600s;
    }
}
NGINX
sudo ln -s /etc/nginx/sites-available/apiloveable /etc/nginx/sites-enabled/
sudo nginx -t && sudo systemctl reload nginx
```

`proxy_buffering off` lets streamed responses reach the browser as they are produced. The
`Upgrade` headers allow WebSocket connections. The long read timeout keeps streams open.

## Get the certificate

The DNS record must already point to the server. This accepts Let's Encrypt's terms.

```bash
sudo certbot --nginx -d apiloveable.vibhuxyz.live --redirect --agree-tos --register-unsafely-without-email
sudo certbot renew --dry-run
```

certbot adds the 443 lines and the HTTP-to-HTTPS redirect to the file. Renewal is automatic
through `certbot.timer`. With no email registered, you get no expiry warnings.

## Verify

```bash
sudo ss -ltnp | grep -E ':(80|443|3001) '
curl -s https://apiloveable.vibhuxyz.live/health
```

![Server after the fix](images/server-status.jpg)
