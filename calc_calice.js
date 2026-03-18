/**
 * calc_calice.js - Motor de Cálculo para Fundações em Cálice Fixos (NBR 9062 / Leonhardt)
 */

function calculateCalice(inputs) {
    // 1. Desestruturando as Entradas [cm, kN, kN.m, MPa]
    const { hx, hy, lemb, fck, ec, f, MSd, NSd, VSd, roughness, bitolaSup, bitolaVert } = inputs;

    // Constantes e Conversões
    const fyd = 500 / 1.15; // [MPa] Aço CA-50
    const fck_MPa = fck;
    const fcd = fck_MPa / 1.4; // [MPa]
    
    // Parâmetros de rugosidade (NBR 9062)
    let mu; // Coeficiente de atrito
    let beta; // Relação para embutimento mínimo
    if (roughness === 'rugosa') {
        mu = 0.6;
        beta = 1.0; 
    } else { // 'lisa'
        mu = 0.3;
        beta = 1.5; // Exige um cálice mais profundo
    }

    // 2. Verificações Geométricas
    const emb_minimo = beta * Math.max(hx, hy); // [cm]
    const checkEmb = lemb >= emb_minimo;

    // 3. Método de Bielas e Tirantes (Esforços no Colarinho)
    // O momento tende a girar o pilar dentro do cálice, criando uma alavanca.
    // Braço de alavanca z ≈ 0.85 * lemb (ou 0.9. Vamos usar distância centro a centro da pressão de contato)
    const z_alavanca = 0.85 * (lemb / 100); // [m]

    // H_sup (Força de compressão na biela superior / Parede frontal-topo)
    // H_sup = M / z + V + (parcelas do atrito, vamos ser conservadores e ignorar atrito aliviando tração neste simplificado)
    const H_sup = (MSd / z_alavanca) + VSd; // [kN]

    // H_inf (Força na biela inferior / Parede de fundo-base)
    const H_inf = H_sup - VSd; // [kN]

    // 4. Verificação de Tensão na Biela de Concreto (Boca do Cálice)
    // A força H_sup é dissipada em uma área de contato A_contato ≈ h_y * (0.2 * lemb)
    const h_contato = 0.2 * lemb; // [cm] altura teórica da área comprimida superior
    const A_contato = hy * h_contato; // [cm²]
    const sigma_biela = (H_sup / A_contato) * 10; // [MPa] conversão kN/cm² -> MPa
    // Tensão limite (Cálice e pilar em contato direto / fissurado)
    const fcd_limite = 0.85 * fcd; // [MPa]
    const checkBiela = sigma_biela <= fcd_limite;

    // 5. Dimensionamento das Armaduras (Colarinho e Paredes)
    // Armadura Principal Superior (Tirante que envolve o topo do cálice)
    // A_sh,sup = H_sup / fyd
    const Ash_sup = (H_sup / (fyd * 10)) * 1.0; // [cm²], multiplicado por 10 p/ kN/cm²

    // Armadura Principal Inferior
    const Ash_inf = (H_inf / (fyd * 10)) * 1.0; // [cm²]

    // Armadura Vertical (Costura da Biela e suspensão de forças de atrito)
    // Para rugoso parte de NSd e VSd se transfere por atrito pras paredes antes de chegar ao fundo.
    // Vamos estimar Asv mínima e de suspensão (Vsd/fyd)
    const Asv_suspensao = (VSd / (fyd * 10)); // [cm²]
    // A_sv,min ao redor do cálice (taxa minima de 0.15% por face por ex)
    const perimetro_parede = 2 * (hx + 2*f + 2*ec) + 2 * (hy + 2*f + 2*ec);
    const Asv_min = 0.0015 * perimetro_parede * ec; // [cm²] total
    const Asv_final = Math.max(Asv_suspensao, Asv_min); // Simplificado [cm²]

    // 6. Verificação de Punção na Base (Fundo do Cálice)
    // Área de punção crítica -> perímetro do pilar + folga. 
    // Altura útil da laje de fundo da fundação (como não pedimos espessura da base, assumimos base rígida, 
    // mas vamos calcular a tensão nominal direta N/A e comparar com tau_Rd2)
    const area_base_pilar = (hx * hy); // [cm²]
    // A compressão NSd vai toda pro fundo do cálice (se for lisa). Se for rugosa, atrito alivia.
    const N_fundo = roughness === 'lisa' ? NSd : NSd * 0.8; // Atrito segura uns 20%
    const tensao_fundo = (N_fundo / area_base_pilar) * 10; // [MPa]
    
    // Resistencia limite do concreto no esmagamento simples sob carga localizada
    const limite_esmagamento = 1.0 * fcd; // [MPa]
    // OBS: A verificação de punção real (cone) dependeria da geometria da BASE da sapata. 
    // Como focamos no colarinho térmos essa tensão como proxy de "Esmagamento do Fundo".
    const checkPuncao = tensao_fundo <= limite_esmagamento;

    // 7. Detalhamento das Armaduras em Barras
    // Área de uma barra em cm² (bitola em mm -> d/10 em cm)
    const areaBarraSup = (Math.PI * Math.pow(bitolaSup / 10, 2)) / 4;
    const areaBarraVert = (Math.PI * Math.pow(bitolaVert / 10, 2)) / 4;

    const n_barras_sup = Math.ceil(Ash_sup / areaBarraSup);
    const n_barras_inf = Math.ceil(Ash_inf / areaBarraSup);
    const n_barras_vert = Math.ceil(Asv_final / areaBarraVert);

    return {
        H_sup: H_sup,
        H_inf: H_inf,
        Ash_sup: Ash_sup,
        Ash_inf: Ash_inf,
        Asv: Asv_final,
        n_barras_sup: n_barras_sup,
        n_barras_inf: n_barras_inf,
        n_barras_vert: n_barras_vert,
        sigma_biela: sigma_biela,
        limite_biela: fcd_limite,
        tensao_fundo: tensao_fundo,
        limite_fundo: limite_esmagamento,
        emb_minimo: emb_minimo,
        checkEmb: checkEmb,
        checkBiela: checkBiela,
        checkPuncao: checkPuncao,
        // Geometria pra desenho
        geo: {
            hx, hy, ec, f, lemb,
            total_x: hx + 2*f + 2*ec,
            total_y: hy + 2*f + 2*ec
        }
    };
}
