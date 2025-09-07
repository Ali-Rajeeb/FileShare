import express from 'express';
import session from 'express-session';
import bcrypt from 'bcrypt';
import multer from 'multer';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import slugify from 'slugify';
import expressLayouts from 'express-ejs-layouts';

// ───────────────── Dosya Yolu Ayarları ─────────────────
const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

// ───────────────── Uygulama ve Port ─────────────────
const app  = express();
const PORT = 3000;

// ───────────────── EJS ve Layout Ayarları ─────────────────
app.use(expressLayouts);
app.set('layout', 'layout'); // views/layout.ejs dosyasını kullan
app.set('view engine', 'ejs');

// ───────────────── Middleware'ler ─────────────────
app.use(express.urlencoded({ extended: true }));
app.use(session({
  secret: 'simple-share-secret-key',
  resave: false,
  saveUninitialized: false
}));


app.use((req, res, next) => {
  res.locals.user = req.session.user;
  next();
});

// Statik dosyaları servis et
app.use(express.static(path.join(__dirname, 'public')));


// ───────────────── JSON Yardımcıları ─────────────────
const uPath = path.join(__dirname, 'data', 'users.json');
const fPath = path.join(__dirname, 'data', 'files.json');

const readJSON  = (p) => JSON.parse(fs.readFileSync(p, 'utf-8') || '[]');
const writeJSON = (p, data) => fs.writeFileSync(p, JSON.stringify(data, null, 2));

// ───────────────── Multer: dosya yükleme ayarı ─────────────────
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const dir = path.join(__dirname, 'uploads', req.session.user);
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename: (req, file, cb) => {
    const ext  = path.extname(file.originalname);
    const base = slugify(path.basename(file.originalname, ext), {
  lower: true,
  strict: false,      // özel karakterleri koru
  locale: 'tr'        // Türkçe’ye özel harf dönüşümü
});


    cb(null, `${Date.now()}-${base}${ext}`);
  }
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB
fileFilter: (req, file, cb) => {
  cb(null, true);  // Tüm dosyalara izin ver
}

});

// ───────────────── Giriş Kontrolü Middleware ─────────────────
const ensureAuth = (req, res, next) =>
  req.session.user ? next() : res.redirect('/login');

// ───────────────── Routes ─────────────────

// Ana sayfa: tüm dosyalar
app.get('/', (req, res) => {
  const files = readJSON(fPath);
  res.render('dashboard', { user: req.session.user, files });
});

// Kayıt sayfası ve işlevi
app.get('/register', (req, res) => res.render('register', { msg: null }));
app.post('/register', async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) return res.render('register', { msg: 'Boş alan bırakmayın' });

  const users = readJSON(uPath);
  if (users.find(u => u.username === username))
    return res.render('register', { msg: 'Kullanıcı zaten var' });

  const hash = await bcrypt.hash(password, 10);
  users.push({ username, hash });
  writeJSON(uPath, users);
  res.redirect('/login');
});

// Giriş sayfası ve işlevi
app.get('/login', (req, res) => res.render('login', { msg: null }));
app.post('/login', async (req, res) => {
  const { username, password } = req.body;
  const user = readJSON(uPath).find(u => u.username === username);
  if (!user || !(await bcrypt.compare(password, user.hash)))
    return res.render('login', { msg: 'Hatalı bilgi' });

  req.session.user = username;
  res.redirect('/');
});

// Çıkış
app.get('/logout', (req, res) => {
  req.session.destroy(() => res.redirect('/'));
});

// Kendi dosyaları
app.get('/my-files', ensureAuth, (req, res) => {
  const files = readJSON(fPath).filter(f => f.owner === req.session.user);
  res.render('my-files', { user: req.session.user, files });
});


app.get('/edit/:id', ensureAuth, (req, res) => {
  const files = readJSON(fPath);
  const file = files.find(f => f.id === req.params.id);
  if (!file || file.owner !== req.session.user) return res.status(403).send('Yetkisiz');

  const filePath = path.join(__dirname, 'uploads', file.owner, file.stored);
  let content = '';
  try {
    if (file.mime.startsWith('text') || file.mime === 'application/json' || file.mime.includes('javascript') || file.mime.includes('html')) {
      content = fs.readFileSync(filePath, 'utf-8');
    } else {
      content = '[Bu dosya düzenlenemez. Yalnızca metin tabanlı dosyalar düzenlenebilir.]';
    }
  } catch (e) {
    content = '[Dosya okunamadı]';
  }

  res.render('edit', {
    file,
    content,
    editable: content.startsWith('[') === false,
    msg: null
  });
});


app.post('/update/:id', ensureAuth, upload.single('file'), (req, res) => {
  const { filename, content } = req.body;
  const files = readJSON(fPath);
  const index = files.findIndex(f => f.id === req.params.id);
  if (index === -1 || files[index].owner !== req.session.user) return res.status(403).send('Yetkisiz');

  const file = files[index];
  const ext = path.extname(file.stored);
  const oldPath = path.join(__dirname, 'uploads', file.owner, file.stored);
  const newStored = `${Date.now()}-${slugify(filename, { lower: true, locale: 'tr' })}${ext}`;
  const newPath = path.join(__dirname, 'uploads', file.owner, newStored);

  let updated = false;

  try {
    if (req.file) {
      // Yeni dosya yüklendiyse
      fs.writeFileSync(newPath, fs.readFileSync(req.file.path));
      fs.unlinkSync(req.file.path);
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      updated = true;

      files[index] = {
        ...file,
        original: req.file.originalname,
        stored: newStored,
        size: req.file.size,
        mime: req.file.mimetype,
        time: new Date().toISOString()
      };

    } else if (file.mime.startsWith('text') || file.mime.includes('json') || file.mime.includes('html') || file.mime.includes('javascript')) {
      // Metin dosyası düzenlendi
      fs.writeFileSync(newPath, content, 'utf-8');
      if (fs.existsSync(oldPath)) fs.unlinkSync(oldPath);
      updated = true;

      files[index] = {
        ...file,
        original: filename + ext,
        stored: newStored,
        time: new Date().toISOString()
      };
    } else {
      // Metin tabanlı olmayan dosya ama sadece ismi değiştirildi
      if (filename && filename !== file.original.replace(/\.[^/.]+$/, '')) {
        const renamedStored = `${Date.now()}-${slugify(filename, { lower: true, locale: 'tr' })}${ext}`;
        const renamedPath = path.join(__dirname, 'uploads', file.owner, renamedStored);
        fs.renameSync(oldPath, renamedPath);

        files[index] = {
          ...file,
          original: filename + ext,
          stored: renamedStored,
          time: new Date().toISOString()
        };
        updated = true;
      }
    }

    if (updated) {
      writeJSON(fPath, files);
      res.redirect('/my-files');
    } else {
      res.render('edit', {
        file,
        content,
        editable: file.mime.startsWith('text'),
        msg: 'Dosyada değişiklik yapılmadı.'
      });
    }
  } catch (e) {
    res.render('edit', {
      file,
      content,
      editable: file.mime.startsWith('text'),
      msg: 'Hata: ' + e.message
    });
  }
});





// Yükleme formu
app.get('/upload', ensureAuth, (req, res) =>
  res.render('upload', {
    user: req.session.user,
    msg: null,
    includeUploadJS: true // 👈 BUNU EKLE
  }));

// Yükleme işlemi
app.post('/upload', ensureAuth, upload.single('file'), (req, res) => {
  if (!req.file)
    return res.render('upload', { user: req.session.user, msg: 'Dosya uygun değil.' });

  const files = readJSON(fPath);
  files.push({
    id: Date.now().toString(36),
    owner: req.session.user,
    original: req.file.originalname,
    stored: req.file.filename,
    size: req.file.size,
    mime: req.file.mimetype,
    time: new Date().toISOString()
  });
  writeJSON(fPath, files);
  res.redirect('/my-files');
});

// Silme işlemi
app.post('/delete/:id', ensureAuth, (req, res) => {
  const files = readJSON(fPath);
  const file  = files.find(f => f.id === req.params.id);
  if (!file || file.owner !== req.session.user) return res.status(403).send('Yetkisiz');

  fs.unlinkSync(path.join(__dirname, 'uploads', file.owner, file.stored));
  writeJSON(fPath, files.filter(f => f.id !== file.id));
  res.redirect('/my-files');
});

// Dosya indirme
app.get('/download/:owner/:stored', (req, res) => {
  const filePath = path.join(__dirname, 'uploads', req.params.owner, req.params.stored);
  if (fs.existsSync(filePath)) return res.download(filePath);
  res.status(404).send('Dosya yok');
});

// Sunucuyu başlat
app.listen(PORT, () => console.log(`🚀 http://localhost:${PORT}`));
