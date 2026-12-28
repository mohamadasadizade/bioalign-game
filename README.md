# BioAlign | بایوالاین

**▶ Live Demo / اجرای زنده بازی:** [https://mohamadasadizade.github.io/bioalign-game/](https://mohamadasadizade.github.io/bioalign-game/)

An interactive **bilingual (English / Persian)** biological sequence alignment game inspired by citizen-science projects like Phylo. Behind every colored tile move is a real **Multiple Sequence Alignment (MSA)** engine with affine gap penalties, live Sum-of-Pairs scoring, consensus building, and FASTA/Clustal import & export.

یک بازی دوزبانه (**فارسی / انگلیسی**) هم‌ترازسازی توالی‌های زیستی با موتور واقعی **Sum-of-Pairs**، جریمه شکاف آفین، مقایسه با الگوریتم پایه **Needleman-Wunsch** و ورود/خروجی استاندارد **FASTA / Clustal**.

## Features / ویژگی‌ها
- **Game View ↔ Bio View** — Play purely by matching jewel colors, or switch instantly to scientific nucleotide/amino-acid view with conservation bars and consensus sequence.
- **Real Bioinformatics Engine** — Sum-of-Pairs (SP) scoring with affine gap penalties, semi-global terminal gap handling, Shannon entropy, and a Needleman-Wunsch progressive baseline target.
- **6 Curated Real-Inspired Levels** — TATA-box promoter, Kozak mRNA motif (RNA), CRISPR repeats, Beta-globin (HbS sickle-cell mutation), Insulin B-chain (protein physicochemical matrix), and evolutionary indels.
- **FASTA & Clustal I/O** — Export your aligned sequences or paste your own custom FASTA dataset (DNA, RNA, or protein) to turn it into a playable puzzle.
- **Bilingual (`FA | EN`)** — Seamless RTL Persian and LTR English switching with persisted preference.
- **Zero Dependencies** — Pure static HTML, CSS, and JavaScript. Works offline and runs directly on GitHub Pages.

## Run Locally / اجرای محلی
Open `index.html` directly in your browser, or serve the folder with any static HTTP server:
```bash
python -m http.server 8000
```

## Deploy to GitHub Pages
1. Push all files in this folder to the root of a GitHub repository.
2. Go to **Settings → Pages**.
3. Under **Build and deployment**, select **Deploy from a branch** → `main` → `/ (root)` and click **Save**.
4. Your live site will be available at `https://<username>.github.io/<repo-name>/`.
