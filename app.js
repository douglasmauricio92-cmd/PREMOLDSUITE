/**
 * app.js - Interface de Usuário e Gráficos
 */

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('calc-form');
    
    // Resultados
    const resMsd = document.getElementById('res-msd');
    const resMrd = document.getElementById('res-mrd');
    const resVsd = document.getElementById('res-vsd');
    const resVrd = document.getElementById('res-vrd');
    const resSigmaInf = document.getElementById('res-sigma-inf');
    const resDeflection = document.getElementById('res-deflection');
    const badgeStatus = document.getElementById('badge-status');
    const btnExport = document.getElementById('btn-export');

    // Canvas
    const canvas = document.getElementById('sectionCanvas');
    const ctx = canvas.getContext('2d');

    // Inicializa o diagrama
    drawSection('21', 6, 0);

    // Atualiza diagrama ao mudar tipo de laje
    const radioButtons = document.querySelectorAll('input[name="slabType"]');
    radioButtons.forEach(radio => {
        radio.addEventListener('change', (e) => {
            const numStrands = parseInt(document.getElementById('strands').value) || 0;
            const numTopStrands = parseInt(document.getElementById('topStrands').value) || 0;
            drawSection(e.target.value, numStrands, numTopStrands);
        });
    });

    document.getElementById('strands').addEventListener('input', (e) => {
        const type = document.querySelector('input[name="slabType"]:checked').value;
        const numTopStrands = parseInt(document.getElementById('topStrands').value) || 0;
        drawSection(type, parseInt(e.target.value) || 0, numTopStrands);
    });
    
    document.getElementById('topStrands').addEventListener('input', (e) => {
        const type = document.querySelector('input[name="slabType"]:checked').value;
        const numStrands = parseInt(document.getElementById('strands').value) || 0;
        drawSection(type, numStrands, parseInt(e.target.value) || 0);
    });

    form.addEventListener('submit', (e) => {
        e.preventDefault();

        // 1. Coletar dados
        const inputs = {
            slabType: document.querySelector('input[name="slabType"]:checked').value,
            span: parseFloat(document.getElementById('span').value),
            fck: parseFloat(document.getElementById('fck').value),
            g2: parseFloat(document.getElementById('g2').value),
            q: parseFloat(document.getElementById('q').value),
            strands: parseInt(document.getElementById('strands').value) || 0,
            topStrands: parseInt(document.getElementById('topStrands').value) || 0,
            strandTypeStr: document.getElementById('strandType').value,
            topStrandTypeStr: document.getElementById('topStrandType').value
        };

        // 2. Calcular
        const result = calculateHollowCore(inputs);

        // 3. Atualizar Interface
        updateUI(result);
        drawSection(inputs.slabType, inputs.strands, inputs.topStrands);
    });

    function updateUI(result) {
        // Formatar números
        resMsd.innerText = result.Msd.toFixed(2);
        resMrd.innerText = result.Mrd.toFixed(2);
        resVsd.innerText = result.Vsd.toFixed(2);
        resVrd.innerText = result.VRd1.toFixed(2);
        resSigmaInf.innerText = result.sigmaInf.toFixed(2);
        resDeflection.innerText = result.deflection.toFixed(2);

        // Analisar status
        let isOverallSafe = true;

        if (!result.isSafeFlexure) {
            resMrd.parentElement.style.color = 'var(--error-color)';
            isOverallSafe = false;
        } else {
            resMrd.parentElement.style.color = 'var(--text-main)';
        }

        if (!result.isSafeShear) {
            resVrd.parentElement.style.color = 'var(--error-color)';
            isOverallSafe = false;
        } else {
            resVrd.parentElement.style.color = 'var(--text-main)';
        }

        if (result.isCracked) { // Tração (positivo) na borda inferior em laje protendida geralmente é evitado
            resSigmaInf.parentElement.style.color = 'var(--error-color)';
            isOverallSafe = false;
        } else {
            resSigmaInf.parentElement.style.color = 'var(--text-main)';
        }

        if (isOverallSafe) {
            badgeStatus.className = 'badge success';
            badgeStatus.innerText = 'VERIFICAÇÃO OK';
            badgeStatus.style.backgroundColor = 'rgba(16, 185, 129, 0.15)';
            badgeStatus.style.color = 'var(--success-color)';
            // Animation success effect on badge
            badgeStatus.style.transform = 'scale(1.1)';
            setTimeout(() => badgeStatus.style.transform = 'scale(1)', 300);
        } else {
            badgeStatus.className = 'badge error';
            badgeStatus.innerText = 'NÃO PASSA';
            badgeStatus.style.backgroundColor = 'rgba(239, 68, 68, 0.15)';
            badgeStatus.style.color = 'var(--error-color)';
            // Animation error effect
            badgeStatus.style.transform = 'translateX(-5px)';
            setTimeout(() => {
                badgeStatus.style.transform = 'translateX(5px)';
                setTimeout(() => badgeStatus.style.transform = 'translateX(0)', 100);
            }, 100);
        }
    }

    function drawSection(type, numStrands, numTopStrands = 0) {
        // Limpar canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        const width = canvas.width;
        const height = canvas.height;
        const scale = type === '21' ? 4.5 : 4.0; // Fator de escala visual

        // Geometria da Laje
        const b = 120 * scale; // Largura visual
        const h = parseInt(type) * scale; // Altura visual

        const startX = (width - b) / 2;
        const startY = (height - h) / 2;

        // Fundo (Concreto)
        ctx.fillStyle = '#64748b'; // Slate 500
        ctx.beginPath();
        ctx.roundRect(startX, startY, b, h, 4);
        ctx.fill();

        // Alvéolos (Furos)
        const numHoles = 6;
        const holeRadius = (h * 0.6) / 2;
        const spacing = b / numHoles;
        
        ctx.fillStyle = '#0f1322'; // Cor de fundo da UI para furar
        for (let i = 0; i < numHoles; i++) {
            const cx = startX + spacing / 2 + (i * spacing);
            const cy = startY + h / 2;
            ctx.beginPath();
            ctx.ellipse(cx, cy, holeRadius * 0.8, holeRadius, 0, 0, 2 * Math.PI);
            ctx.fill();
        }

        // Cordoalhas (Aço)
        ctx.fillStyle = '#ef4444'; // Red 500 para destaque
        
        // --- Inferiores ---
        if (numStrands > 0) {
            const strandSpacing = b / (numStrands + 1);
            const strandY = startY + h - (4 * scale); // 4cm do fundo

            for (let i = 0; i < numStrands; i++) {
                const cx = startX + strandSpacing * (i + 1);
                ctx.beginPath();
                ctx.arc(cx, strandY, 3, 0, 2 * Math.PI);
                ctx.fill();
            }
        }
        
        // --- Superiores ---
        if (numTopStrands > 0) {
            const strandSpacing = b / (numTopStrands + 1);
            const strandY = startY + (4 * scale); // 4cm do topo

            for (let i = 0; i < numTopStrands; i++) {
                const cx = startX + strandSpacing * (i + 1);
                ctx.beginPath();
                ctx.arc(cx, strandY, 3, 0, 2 * Math.PI);
                ctx.fill();
            }
        }

        // Linha Neutra Visual (Apenas estética)
        ctx.strokeStyle = '#3b82f6';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        const cgY = startY + (h / 2); // Simplificado visualmente
        ctx.moveTo(startX - 20, cgY);
        ctx.lineTo(startX + b + 20, cgY);
        ctx.stroke();
        ctx.setLineDash([]);
        
        // Texto
        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px Inter';
        ctx.fillText(`Seção ${type}cm (Inf: ${numStrands} | Sup: ${numTopStrands})`, 10, 20);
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
            script.onload = () => generatePDF(element, originalText);
            document.body.appendChild(script);
        } else {
            generatePDF(element, originalText);
        }
    });

    function generatePDF(element, originalText) {
        btnExport.innerHTML = '⚙️ Gerando PDF...';
        // Configurações do PDF
        const opt = {
            margin:       10,
            filename:     `HollowCorePro_Relatorio.pdf`,
            image:        { type: 'jpeg', quality: 0.98 },
            html2canvas:  { scale: 2, useCORS: true, backgroundColor: '#0c0f1a' },
            jsPDF:        { unit: 'mm', format: 'a4', orientation: 'portrait' }
        };

        // Adiciona uma classe temporária para ajustar layout de impressão se necessário
        element.classList.add('pdf-exporting');

        html2pdf().set(opt).from(element).save().then(() => {
            btnExport.innerHTML = originalText;
            btnExport.disabled = false;
            element.classList.remove('pdf-exporting');
        });
    }

    // Dispara o cálculo inicial automático assim que a página carrega
    form.dispatchEvent(new Event('submit'));
});
