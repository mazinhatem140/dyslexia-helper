# Deploy Dyslexia Helper to Railway.app (FREE)

**Free tier includes:** 5GB storage, 672 GB-hours compute (enough for 1 app running 24/7)

---

## 🚀 Quick Deploy (5 minutes)

### Option 1: Connect GitHub (Recommended)

**Step 1: Push to GitHub**
```bash
git remote add origin https://github.com/yourusername/dyslexia-helper.git
git branch -M main
git push -u origin main
```

**Step 2: Deploy on Railway**
1. Go to https://railway.app
2. Click "New Project"
3. Select "Deploy from GitHub repo"
4. Choose `dyslexia-helper` repository
5. Railway auto-detects the Dockerfile
6. Click "Deploy"

✅ **Done!** Your app is live in 2-3 minutes

---

### Option 2: Deploy Without GitHub

**Step 1: Install Railway CLI**
```bash
npm install -g @railway/cli
```

Or download from https://railway.app/cli

**Step 2: Login & Deploy**
```bash
railway login
cd dyslexia-helper
railway init
railway up
```

**Step 3: Get your URL**
```bash
railway open
```

---

## 🔧 Configuration

### Set Environment Variables

After deployment, go to **Project Settings → Variables**:

```env
APP_NAME=Dyslexia Helper
APP_VERSION=1.0.0
APP_ENV=production
LOG_LEVEL=info
CORS_ORIGINS=["https://your-railway-url.com"]
```

**To find your URL:**
1. Go to your project on Railway
2. Click on the service
3. Click "Settings" → "Domains"
4. Your URL is listed there (auto-generated: `xxxx-production.up.railway.app`)

---

## 📊 What You Get Free

| Feature | Free Tier |
|---------|-----------|
| Compute | 672 GB-hours/month |
| Storage | 5 GB |
| Bandwidth | Unlimited |
| Projects | Unlimited |
| Environment | Auto HTTPS included |
| Support | Community |

**Cost breakdown:**
- 1 app running 24/7 = ~720 GB-hours/month
- Free tier = 672 GB-hours/month
- **Cost for 1 month:** ~$2-3 (or stay under free limit by optimizing)

---

## 🎯 Optimization for Free Tier

### Keep Within Free Limits

1. **Stop during off-hours** (if not needed 24/7)
   ```bash
   railway down  # Stops the service
   railway up    # Restarts it
   ```

2. **Use Nixpacks for smaller builds**
   - Railway automatically optimizes builds

3. **Monitor usage**
   - Railway dashboard shows real-time usage
   - Set spending alerts

---

## ✅ Verification

### After Deployment

1. **Get your URL:**
   ```
   https://your-app-production.up.railway.app
   ```

2. **Test the health endpoint:**
   ```bash
   curl https://your-app-production.up.railway.app/api/v1/health
   ```

3. **Open in browser:**
   ```
   https://your-app-production.up.railway.app
   ```

4. **Test features:**
   - Load home page
   - Try examples
   - Test text-to-speech

---

## 🔄 Automatic Updates

Once connected to GitHub:

1. **Every push to main** → Auto-deploys
2. **Automatic Dockerfile build** → No config needed
3. **Zero downtime** → Blue-green deployment

---

## 🆘 Troubleshooting

### App Won't Start

**Check logs:**
1. Go to Railway dashboard
2. Click your service
3. Click "Logs" tab
4. Look for error messages

**Common issues:**
- Port 8001 → Should be 8001 (Railway exposes it)
- Database permissions → Should auto-work
- Missing environment variables → Check "Variables"

### Database Issues

SQLite works fine on Railway. Data persists in `/app/backend/data/`

**To backup:**
```bash
railway run mkdir -p backups
railway run cp backend/data/dyslexia_helper.db backups/
```

### High Resource Usage

If hitting free tier limits:
1. Reduce number of worker processes (in Dockerfile)
2. Clear old database entries
3. Upgrade to paid tier ($5/month)

---

## 💰 When to Upgrade

**Upgrade when:**
- App hits free tier limits (672 GB-hours)
- Need custom domain
- Need database backups
- Want priority support

**Cost examples:**
- **$5/month:** 2000 GB-hours + 50GB storage
- **$20/month:** Unlimited
- **Custom domain:** +$10/month

---

## 📱 Custom Domain (Optional)

1. Buy domain (Namecheap, GoDaddy, etc.)
2. Go to Railway → Project → Domains
3. Add custom domain
4. Update DNS records (Railway shows instructions)
5. HTTPS auto-renews

---

## 🔐 Security on Railway

✅ Auto HTTPS (included free)  
✅ DDoS protection  
✅ No SSH access needed  
✅ Environment variables encrypted  
✅ Automatic backups (Pro)  

---

## 📊 Monitoring

### Free Tools

**Railway Dashboard:**
- Real-time logs
- CPU/Memory usage
- Deployment history
- Error tracking

**Health Checks:**
```bash
# Every 5 minutes
curl https://your-app.up.railway.app/api/v1/health
```

---

## 🎉 You're Live!

Once deployed:

1. **Share your URL** with others
2. **Monitor logs** in Railway dashboard
3. **Test all features** thoroughly
4. **Celebrate!** 🎊

---

## 📞 Next Steps

### Short Term
- [ ] Deploy to Railway
- [ ] Test all features live
- [ ] Add custom domain (optional)
- [ ] Configure monitoring

### Medium Term
- [ ] Set up backups
- [ ] Upgrade to paid if needed
- [ ] Add team access
- [ ] Monitor performance

### Long Term
- [ ] Consider PostgreSQL
- [ ] Add more users
- [ ] Scale horizontally
- [ ] Optimize costs

---

## 📚 Resources

- [Railway Docs](https://docs.railway.app/)
- [Railway CLI Reference](https://docs.railway.app/cli/commands)
- [Railway Dashboard](https://railway.app/dashboard)
- [Community Support](https://railway.app/support)

---

**Your Dyslexia Helper is about to reach users worldwide! 🌍**
