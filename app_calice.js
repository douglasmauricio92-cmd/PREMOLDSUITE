/**
 * app_calice.js - Interface gráfica do Módulo Fundações (Cálice)
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('calc-form');
    
    // Resultados
    const resHs = document.getElementById('res-hs');
    const resAshSup = document.getElementById('res-ash-sup');
    const resAshInf = document.getElementById('res-ash-inf');
    const resPunc = document.getElementById('res-punc');
    const resAsv = document.getElementById('res-asv');
        
    const unitAshSup = document.getElementById('res-ash-sup-unit');
    const unitAshInf = document.getElementById('res-ash-inf-unit');
    const unitAsv = document.getElementById('res-asv-unit');
    const badgeStatus = document.getElementById('badge-status');
    const btnExport = document.getElementById('btn-export');

    // Canvas
    const canvas = document.getElementById('sectionCanvas');
    const ctx = canvas.getContext('2d');

    // Inputs que afetam gráficos
    const inputsGeometria = ['hx', 'hy', 'lemb', 'ec', 'f'];
    inputsGeometria.forEach(id => {
        document.getElementById(id).addEventListener('input', () => {
            const tempInputs = getInputs();
            drawCalice(tempInputs);
        });
    });

    function getInputs() {
        return {
            hx: parseFloat(document.getElementById('hx').value) || 0,
            hy: parseFloat(document.getElementById('hy').value) || 0,
            lemb: parseFloat(document.getElementById('lemb').value) || 0,
            fck: parseFloat(document.getElementById('fck').value) || 0,
            ec: parseFloat(document.getElementById('ec').value) || 0,
            f: parseFloat(document.getElementById('f').value) || 0,
            MSd: parseFloat(document.getElementById('MSd').value) || 0,
            NSd: parseFloat(document.getElementById('NSd').value) || 0,
            VSd: parseFloat(document.getElementById('VSd').value) || 0,
            roughness: document.querySelector('input[name="roughness"]:checked').value,
            bitolaSup: parseFloat(document.getElementById('bitolaSup').value) || 10.0,
            bitolaVert: parseFloat(document.getElementById('bitolaVert').value) || 8.0
        };
    }

    form.addEventListener('submit', (e) => {
        e.preventDefault();
        const inputs = getInputs();
        const result = calculateCalice(inputs);
        
        updateUI(result);
        drawCalice(inputs, result);
    });

    function updateUI(result) {
        const dSup = (parseFloat(document.getElementById('bitolaSup').value) || 10).toFixed(1);
        const dVert = (parseFloat(document.getElementById('bitolaVert').value) || 8).toFixed(1);

        resHs.innerHTML = `H<sub>s</sub> = ${result.H_sup.toFixed(1)}`;
        
        // Formnatação das Barras
        resAshSup.innerText = `${result.n_barras_sup} Ø ${dSup} mm`;
        unitAshSup.innerText = `(${result.Ash_sup.toFixed(2)} cm²)`;
        
        if (result.n_barras_inf <= 0) {
            resAshInf.innerText = `Arm. Mínima`;
            unitAshInf.innerText = `(${result.Ash_inf.toFixed(2)} cm²)`;
        } else {
            resAshInf.innerText = `${result.n_barras_inf} Ø ${dSup} mm`;
            unitAshInf.innerText = `(${result.Ash_inf.toFixed(2)} cm²)`;
        }

        resAsv.innerText = `${result.n_barras_vert} Ø ${dVert} mm`;
        unitAsv.innerText = `(${result.Asv.toFixed(2)} cm²)`;
        
        // Formata tensão de fundo vs Limite de Esmagamento/Punção
        resPunc.innerText = `${result.tensao_fundo.toFixed(1)} / ${result.limite_fundo.toFixed(1)}`;

        let isSafe = true;

        if (!result.checkEmb) {
            isSafe = false;
        }
        
        if (!result.checkBiela) {
            isSafe = false;
        }

        if (!result.checkPuncao) {
            resPunc.parentElement.style.color = 'var(--error-color)';
            isSafe = false;
        } else {
            resPunc.parentElement.style.color = 'var(--text-main)';
        }

        if (isSafe) {
            badgeStatus.className = 'badge success';
            badgeStatus.innerText = 'VERIFICAÇÃO OK';
            badgeStatus.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
            badgeStatus.style.color = 'var(--success-color)';
        } else {
            let msg = 'NÃO PASSA';
            if (!result.checkEmb) msg += ' (Emb. Curto)';
            else if (!result.checkBiela) msg += ' (Biela do Colarinho)';
            else if (!result.checkPuncao) msg += ' (Esmagamento Fundo)';

            badgeStatus.className = 'badge error';
            badgeStatus.innerText = msg;
            badgeStatus.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
            badgeStatus.style.color = 'var(--error-color)';
        }
    }

    function drawCalice(inputs, result = null) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        const width = canvas.width;
        const height = canvas.height;
        
        // Vista superior do cálice (Planta)
        const scale = 1.5; 
        
        const h_x = inputs.hx * scale;
        const h_y = inputs.hy * scale;
        const e_c = inputs.ec * scale;
        const folga = inputs.f * scale;

        const calice_x = h_x + 2*folga + 2*e_c;
        const calice_y = h_y + 2*folga + 2*e_c;

        const startX = (width - calice_x) / 2;
        const startY = (height - calice_y) / 2;

        // 1. Paredes Externas do Colarinho (Concreto)
        ctx.fillStyle = '#64748b'; // Slate 500
        ctx.shadowColor = 'rgba(0,0,0,0.5)';
        ctx.shadowBlur = 10;
        ctx.fillRect(startX, startY, calice_x, calice_y);
        ctx.shadowBlur = 0; // reset

        // 2. Furo do Cálice (Interface de graute/folga)
        const furo_x = h_x + 2*folga;
        const furo_y = h_y + 2*folga;
        const furoX = startX + e_c;
        const furoY = startY + e_c;
        ctx.fillStyle = '#0f1322'; // Cor de fundo da UI simulando buraco escuro
        ctx.fillRect(furoX, furoY, furo_x, furo_y);

        // 3. Graute (Preenchimento da folga)
        if (inputs.folga > 0) {
           ctx.fillStyle = '#475569'; // Cinza escuro
           ctx.fillRect(furoX, furoY, furo_x, furo_y);
        }

        // 4. Pilar (Centro)
        const pilarX = furoX + folga;
        const pilarY = furoY + folga;
        ctx.fillStyle = '#94a3b8'; // Slate 400
        ctx.strokeStyle = '#cbd5e1';
        ctx.lineWidth = 2;
        ctx.fillRect(pilarX, pilarY, h_x, h_y);
        ctx.strokeRect(pilarX, pilarY, h_x, h_y);

        // 5. Linhas de cota (Estética)
        ctx.strokeStyle = '#3b82f6';
        ctx.lineWidth = 1;
        ctx.setLineDash([4, 4]);
        
        // Cota X Pilar
        ctx.beginPath();
        ctx.moveTo(pilarX, pilarY - 10);
        ctx.lineTo(pilarX + h_x, pilarY - 10);
        ctx.stroke();

        // Cota Parede Ec
        ctx.strokeStyle = '#ef4444';
        ctx.beginPath();
        ctx.moveTo(startX, startY + calice_y / 2);
        ctx.lineTo(startX + e_c, startY + calice_y / 2);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Textos Críticos
        ctx.fillStyle = '#f8fafc';
        ctx.font = '12px Inter';
        ctx.fillText(`Pilar: ${inputs.hx}x${inputs.hy}cm`, pilarX + 5, pilarY + 15);
        ctx.fillStyle = '#ef4444';
        ctx.fillText(`e=${inputs.ec}`, startX + 5, startY + calice_y / 2 - 5);
        
        if (result && !result.checkEmb) {
            ctx.fillStyle = '#ef4444';
            ctx.fillText(`Embut. Curto! Min: ${result.emb_minimo}cm`, 10, height - 20);
        } else if (result) {
            ctx.fillStyle = '#10b981';
            ctx.fillText(`Emb: OK (${inputs.lemb}cm)`, 10, height - 20);
        }
    }

    // Exportar PDF
    btnExport.addEventListener('click', () => {
        const element = document.querySelector('.app-main');
        const originalText = btnExport.innerHTML;
        btnExport.innerHTML = '⏳ Carregando Módulo...';
        btnExport.disabled = true;

        if (typeof html2pdf === 'undefined') {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js';
            script.onload = () => generatePDF(element, originalText, 'HollowCorePro_Calice');
            document.body.appendChild(script);
        } else {
            generatePDF(element, originalText, 'HollowCorePro_Calice');
        }
    });

    function generatePDF(element, originalText, filename) {
        btnExport.innerHTML = '⚙️ Gerando PDF...';
        const opt = {
            margin:       10,
            filename:     `${filename}.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#0c0f1a' },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        element.classList.add('pdf-exporting');

        html2pdf().set(opt).from(element).save().then(() => {
            btnExport.innerHTML = originalText;
            btnExport.disabled = false;
            element.classList.remove('pdf-exporting');
        });
    }

    // Aciona um Submit ao logar para tela já iniciar calculada
    drawCalice(getInputs());
    form.dispatchEvent(new Event('submit'));
});
