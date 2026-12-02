# Deploy ALIBI to GitHub Pages

The repository is already initialised and committed locally in this folder.
Run these commands from here. You are logged in to GitHub CLI as **umahack**.

## 1. Create the repository and push (one time)

```bash
cd ~/Game_Dev/Beta_Games/Alibi
gh repo create alibi-game --public --source=. --remote=origin --push
```

This creates `github.com/umahack/alibi-game`, adds it as `origin`, and pushes `main`.

## 2. Turn on GitHub Pages (one time)

```bash
gh api -X POST repos/umahack/alibi-game/pages -f build_type=legacy -f "source[branch]=main" -f "source[path]=/"
```

If that command reports Pages already exists, that is fine.
Or do it in the browser: repository → **Settings → Pages → Build and deployment → Source: Deploy from a branch → main / (root) → Save**.

## 3. Get the link

```bash
gh api repos/umahack/alibi-game/pages --jq .html_url
```

It will be `https://umahack.github.io/alibi-game/`. The first deploy takes 1–3 minutes.
Open the link on your phone to check, then share it on WhatsApp.

## Updating the game later

1. Make changes in `Test_Games/Alibi` and run its tests.
2. Run `Test_Games/Alibi/tools/promote-beta.sh` to copy the playable files here.
3. Then:

```bash
cd ~/Game_Dev/Beta_Games/Alibi
git add -A
git commit -m "Describe the change"
git push
```

Pages redeploys automatically within a couple of minutes.

## What is public

Everything in this folder is public once pushed: the game files and this README.
`SOLUTIONS.md` and the `tools/` folder are deliberately **not** copied here, so players cannot see the answers.

## Removing it later

```bash
gh repo delete umahack/alibi-game --yes
```
