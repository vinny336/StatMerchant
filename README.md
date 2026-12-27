# Stat Merchant

A static website: no server, no database, no API keys. Open `index.html` through any web host.

## Put it online (pick one)

**Netlify or Cloudflare Pages (fastest, free):** create an account, choose "deploy manually" / "upload assets", and drag this whole folder in. You get a public address in about a minute and can attach your own domain later.

**GitHub Pages (free, and it updates itself):**
1. Create a new public repository and upload everything in this folder, including the hidden `.github` folder.
2. In the repository: Settings > Pages > Source: "Deploy from a branch", branch `main`, folder `/ (root)`.
3. In Settings > Actions > General, allow workflows to read and write.
The included workflow (`.github/workflows/update.yml`) then rebuilds the stats every morning and the site updates on its own. Run it by hand from the Actions tab the first time to check it works.

## Custom domain (statmerchant.net)

The `CNAME` file in this folder tells GitHub Pages to serve the site at statmerchant.net. At the registrar, add these DNS records:

    A      @     185.199.108.153
    A      @     185.199.109.153
    A      @     185.199.110.153
    A      @     185.199.111.153
    CNAME  www   YOUR-GITHUB-USERNAME.github.io

Then in the repository: Settings > Pages > Custom domain: statmerchant.net, and tick "Enforce HTTPS" once it is offered.

## Refresh the stats by hand

    pip install pandas pyarrow
    python refresh/build.py raw data --fetch

## Notes

- Links to an answer work as `https://your-site/?q=luka last 10 games`.
- Data: sportsdataverse hoopR (CC BY 4.0) for 1996-97 on. Earlier seasons are Basketball-Reference data from public collections (sumitrodatta/bball-reference-datasets, royan963/nba-site-remade, TallData/NBA-Stats). Keep the credit line in the footer.
- Not affiliated with the NBA.
