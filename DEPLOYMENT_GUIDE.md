# Deployment Guide for Dyslexia Helper

This guide covers deploying Dyslexia Helper to production environments.

## 🚀 Deployment Options

### 1. Docker (Recommended)

The easiest way to deploy is using Docker. The project includes a `Dockerfile` and `docker-compose.yml`.

#### Prerequisites
- Docker installed
- Docker Compose (or use `docker build` + `docker run`)

#### Quick Deploy

```bash
docker-compose up -d
```

The app will be available at **http://localhost:8001**

#### Production Configuration

Create a `.env` file for production:

```env
APP_NAME=Dyslexia Helper
APP_VERSION=1.0.0
APP_ENV=production
LOG_LEVEL=info
CORS_ORIGINS=["https://yourdomain.com"]
```

Then deploy:

```bash
docker-compose -f docker-compose.yml up -d
```

#### Building and Pushing to Registry

```bash
# Build
docker build -t dyslexia-helper:1.0.0 .

# Tag for registry
docker tag dyslexia-helper:1.0.0 your-registry/dyslexia-helper:1.0.0

# Push
docker push your-registry/dyslexia-helper:1.0.0
```

### 2. Traditional Server Deployment

#### Prerequisites
- Python 3.11+
- Node.js 20+ (for build only, can remove after)
- A production ASGI server (Gunicorn recommended)
- Nginx or similar reverse proxy

#### Deployment Steps

1. **Build Frontend:**
   ```bash
   cd frontend
   npm install
   npm run build
   rm -rf node_modules  # Optional: save space
   ```

2. **Install Backend Dependencies:**
   ```bash
   cd backend
   python -m venv venv
   source venv/bin/activate  # or `venv\Scripts\activate` on Windows
   pip install -r requirements.txt
   ```

3. **Configure Environment:**
   ```bash
   cp .env.example .env
   # Edit .env with production settings
   ```

4. **Run with Gunicorn:**
   ```bash
   gunicorn -w 4 -k uvicorn.workers.UvicornWorker \
     --bind 127.0.0.1:8001 \
     --access-logfile - \
     --error-logfile - \
     backend.app.main:app
   ```

5. **Configure Nginx:**
   ```nginx
   server {
       listen 80;
       server_name yourdomain.com;

       location / {
           proxy_pass http://127.0.0.1:8001;
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }

       location /static/ {
           alias /path/to/frontend/dist/assets/;
       }
   }
   ```

### 3. Cloud Platforms

#### Heroku

```bash
heroku login
heroku create dyslexia-helper
git push heroku main
heroku config:set APP_ENV=production
```

#### AWS (Elastic Beanstalk)

```bash
eb init dyslexia-helper
eb create production
eb deploy
```

#### Google Cloud (App Engine)

Create `app.yaml`:
```yaml
runtime: python311

entrypoint: gunicorn -w 4 -k uvicorn.workers.UvicornWorker backend.app.main:app

env: standard
```

Then deploy:
```bash
gcloud app deploy
```

#### Railway.app

```bash
# Install Railway CLI
npm i -g railway

# Login and deploy
railway login
railway init
railway up
```

---

## 🔐 Security Checklist

Before deploying to production:

- [ ] Set `APP_ENV=production`
- [ ] Configure proper `CORS_ORIGINS` for your domain
- [ ] Set strong `SECRET_KEY` if needed
- [ ] Enable HTTPS (SSL/TLS)
- [ ] Configure database backups
- [ ] Set up monitoring and logging
- [ ] Review environment variables
- [ ] Update dependencies to latest secure versions
- [ ] Configure rate limiting
- [ ] Enable security headers (see Nginx config)

### Security Headers

Add to Nginx configuration:

```nginx
add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header X-Content-Type-Options "nosniff" always;
add_header X-XSS-Protection "1; mode=block" always;
add_header Referrer-Policy "no-referrer-when-downgrade" always;
add_header Permissions-Policy "geolocation=(), microphone=(), camera=()" always;
```

---

## 📊 Monitoring and Logging

### Application Logs

**Docker:**
```bash
docker-compose logs -f dyslexia-helper
```

**Traditional:**
```bash
tail -f /var/log/dyslexia-helper/error.log
tail -f /var/log/dyslexia-helper/access.log
```

### Health Check Endpoint

```bash
curl http://localhost:8001/api/v1/health
```

Should return:
```json
{"status": "ok"}
```

### Recommended Monitoring Tools

- **Uptime Monitoring:** Uptimerobot, Pingdom
- **Error Tracking:** Sentry, Rollbar
- **Performance:** New Relic, Datadog
- **Logs:** ELK Stack, Splunk

---

## 🔄 Deployment Automation

### GitHub Actions

The project includes GitHub Actions workflows for CI/CD.

**Manual Deployment Trigger:**

```bash
gh workflow run deploy.yml
```

**Automatic Deployment on Tag:**

```bash
# Create and push a version tag
git tag v1.0.0
git push origin v1.0.0
```

This triggers the deployment workflow automatically.

---

## 🔄 Database Management

### SQLite (Default)

Data is stored in `backend/data/dyslexia_helper.db`

**Backup:**
```bash
cp backend/data/dyslexia_helper.db backend/data/backup_$(date +%Y%m%d).db
```

**Docker Persistence:**

Ensure the data volume is mounted in `docker-compose.yml`:
```yaml
volumes:
  - ./backend/data:/app/backend/data
```

### Migration to PostgreSQL (Optional)

For larger deployments, consider PostgreSQL:

1. Update `backend/app/services/db.py`
2. Install dependencies: `pip install psycopg2-binary`
3. Set environment variable: `DATABASE_URL=postgresql://...`

---

## 📈 Scaling

### For Large User Base

1. **Use PostgreSQL** instead of SQLite
2. **Add Redis cache** for session management
3. **Use CDN** for static assets
4. **Load balance** with Nginx/HAProxy
5. **Use separate server** for uploads

### Docker Swarm / Kubernetes

Create a `docker-service.yml` for Swarm:

```yaml
version: '3.8'
services:
  dyslexia-helper:
    image: dyslexia-helper:latest
    ports:
      - "8001:8001"
    environment:
      - APP_ENV=production
    deploy:
      replicas: 3
      resources:
        limits:
          cpus: '0.5'
          memory: 512M
```

Deploy:
```bash
docker stack deploy -c docker-service.yml dyslexia
```

---

## 🆘 Troubleshooting

### App Not Starting

Check logs:
```bash
docker-compose logs dyslexia-helper
```

Common issues:
- Port 8001 already in use
- Database file not writable
- Missing environment variables

### High Memory Usage

- Check for memory leaks in backend
- Increase container memory limit
- Restart periodically with `restart: unless-stopped`

### Database Locked

SQLite can have concurrency issues. Consider:
- Using PostgreSQL
- Implementing request queuing
- Increasing timeout values

### Performance Issues

- Enable compression in Nginx
- Use CDN for static assets
- Cache API responses
- Monitor database query time

---

## 📋 Maintenance

### Regular Tasks

- **Weekly:** Check logs, monitor errors
- **Monthly:** Review backups, update dependencies
- **Quarterly:** Security audit, performance review
- **Annually:** Major version updates, infrastructure review

### Update Procedure

1. Create a maintenance branch
2. Update dependencies
3. Run tests
4. Deploy to staging
5. Test thoroughly
6. Deploy to production
7. Monitor closely

---

## 🎯 Performance Optimization

### Frontend

- Gzip compression (enabled by Vite)
- CSS/JS minification (automatic)
- Image optimization
- Code splitting (implemented)

### Backend

- Connection pooling
- Database query optimization
- Caching strategy
- Async processing for TTS

### Infrastructure

- Use SSD storage
- Enable compression
- Use CDN for static files
- Configure reverse proxy caching

---

## 💰 Cost Optimization

### Docker on Budget VPS

- 1 GB RAM minimum
- 10 GB storage
- Use Alpine Linux images
- Monitor resource usage

### Free/Cheap Options

- **Railway.app:** Free tier available
- **Render.com:** Free tier
- **Oracle Cloud:** Always free tier
- **Heroku:** Free tier (limited)

### Estimated Costs

- **Self-hosted:** $5-20/month
- **Railway:** $5-25/month
- **AWS:** $20-100+/month
- **Heroku:** $7-50+/month

---

## 🚀 Launch Checklist

Before going live:

- [ ] Domain name registered and configured
- [ ] SSL certificate installed
- [ ] Database backup strategy in place
- [ ] Monitoring and alerting configured
- [ ] Environment variables set correctly
- [ ] Rate limiting enabled
- [ ] CORS properly configured
- [ ] Security headers configured
- [ ] Load testing completed
- [ ] Disaster recovery plan documented
- [ ] Team notified and trained
- [ ] Documentation updated

---

## 📞 Support

For deployment issues:
- Check GitHub Issues
- Review logs carefully
- Test locally first
- Ask in discussions

---

**Happy deploying! 🚀**
