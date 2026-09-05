# RENDER DEPLOYMENT & BRANCH MANAGEMENT WORKFLOW GUIDE

## 🎯 Purpose
This workflow provides exact instructions for checking live Render deployments, matching Git commit hashes, handling branch mismatches (`main` vs `master`), and verifying deployment health.

---

## 🛠️ Step-by-Step Deployment Verification Algorithm

### 1. Check Tracked Branch for Target Service
Always verify which branch Render is configured to build from for the target service:
```bash
curl.exe -s -H "Authorization: Bearer rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o" "https://api.render.com/v1/services/{serviceId}"
```
- Inspect `"branch"` property (e.g. `master` vs `main`).

### 2. Dual-Push (`main` & `master`) when Render Tracks `master`
If Render is listening to `master`, but local commits are made on `main`:
```bash
git push origin main
git push origin main:master --force
```

### 3. Check Live Deploy Status & Commit SHA
Query the Render deploys endpoint to verify status:
```bash
curl.exe -s -H "Authorization: Bearer rnd_jGiasP5mGeM1P9sHBUzjUpamjy1o" "https://api.render.com/v1/services/{serviceId}/deploys?limit=1"
```
Check:
- `status`: MUST be `"live"`. If `"build_failed"`, inspect build errors.
- `commit.id`: MUST match the latest local `git log` commit hash.

### 4. Troubleshoot Build Failures
If `status` is `"build_failed"`:
1. Inspect `package.json` for Git merge conflict markers (`<<<<<<< HEAD`).
2. Verify syntax of `package.json` and ensure `Dockerfile` exists for Docker services.
3. Fix issues, re-commit, and re-push.

### 5. Verify Live Endpoint Health
Once `status` turns `"live"`, perform an HTTP GET request to verify responsiveness:
```bash
curl.exe -s "https://{serviceUrl}/api/health"
```
Ensure HTTP status is `200 OK` and JSON response is healthy.
