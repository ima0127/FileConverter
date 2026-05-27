# FileForge — Conversor de Documentos

Convierte documentos directamente en tu navegador. Sin servidores, sin privacidad comprometida.

## Funciones

| Conversión | Motor | Servidor necesario |
|---|---|---|
| Word (.docx) → PDF | docx-preview + jsPDF | ❌ 100% navegador |
| Dividir PDF | pdf-lib | ❌ 100% navegador |
| PDF → Word (.docx) | ConvertAPI | ⚠️ API externa (250 gratis/mes) |

## Estructura del proyecto

```
pdf-converter/
├── index.html          # App principal
├── css/
│   └── style.css       # Estilos (dark mode + gradientes)
├── js/
│   └── app.js          # Lógica de conversión
└── README.md
```

## Configurar PDF → Word (ConvertAPI)

1. Regístrate gratis en [convertapi.com](https://www.convertapi.com/)
2. Copia tu **Secret Key** desde el dashboard
3. Pégala en el campo de API Key dentro de la app
4. La clave se guarda en `localStorage` de tu navegador

El plan gratuito incluye **250 conversiones/mes** — suficiente para uso personal.

## Desplegar en GitHub Pages

### Opción A — Desde la interfaz de GitHub

1. Sube todos los archivos a un repositorio en GitHub
2. Ve a **Settings → Pages**
3. En **Source**, selecciona la rama `main` y la carpeta `/ (root)`
4. Haz clic en **Save**
5. Tu app estará disponible en `https://TU_USUARIO.github.io/REPO_NAME/`

### Opción B — Con Git desde terminal

```bash
# Clonar o inicializar repo
git init
git add .
git commit -m "feat: FileForge initial commit"

# Subir a GitHub
git remote add origin https://github.com/TU_USUARIO/fileforge.git
git branch -M main
git push -u origin main

# Activar GitHub Pages en Settings → Pages → main / root
```

## Desarrollo local

Abre `index.html` directamente en tu navegador o usa cualquier servidor estático:

```bash
# Con Python
python3 -m http.server 3000

# Con Node.js / npx
npx serve .
```

## Librerías utilizadas

- [pdf-lib](https://pdf-lib.js.org/) — manipulación de PDFs
- [docx-preview](https://github.com/VolodymyrBaydalka/docxjs) — renderizado de .docx
- [html2canvas](https://html2canvas.hertzen.com/) — captura de HTML
- [jsPDF](https://github.com/parallax/jsPDF) — generación de PDFs
- [ConvertAPI](https://www.convertapi.com/) — conversión PDF→Word en la nube

## Notas

- Ningún archivo se envía a ningún servidor propio
- La API Key de ConvertAPI se guarda solo en el `localStorage` de tu navegador
- Compatibilidad: Chrome, Firefox, Edge, Safari modernos
