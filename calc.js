/**
 * calc.js - Motor de Cálculo Estrutural para Lajes Alveolares
 */

const CATALOG = {
    '21': {
        h: 21.0,         // Altura [cm]
        b: 120.0,        // Largura [cm]
        A: 1300.0,       // Área da seção de concreto [cm²]
        bw: 36.0,        // Somatório da largura das nervuras (Aproximado para laje 21cm com 6 furos) [cm]
        I: 65000.0,      // Inércia [cm⁴]
        yb: 10.5,        // Distância do CG à fibra inferior [cm]
        yt: 10.5,        // Distância do CG à fibra superior [cm]
        g1: 3.12,        // Peso próprio [kN/m²]
        Winf: 6190.0,    // Módulo Resistente Inferior [cm³] (I/yb)
        Wsup: 6190.0     // Módulo Resistente Superior [cm³] (I/yt)
    },
    '26': {
        h: 26.0,
        b: 120.0,
        A: 1500.0,
        bw: 38.0,        // Somatório da largura das nervuras [cm]
        I: 115000.0,
        yb: 13.0,
        yt: 13.0,
        g1: 3.60,
        Winf: 8846.0,
        Wsup: 8846.0
    }
};

const STRAND_PROPS = {
    '9.5': {
        area: 54.8,      // Área da cordoalha 3/8" [mm²]
        fptk: 1900,      // Tensão de ruptura característica [MPa]
        fpyk: 1710       // Tensão de escoamento [MPa]
    },
    '12.7': {
        area: 98.7,      // Área da cordoalha 1/2" [mm²]
        fptk: 1900,
        fpyk: 1710
    }
};

/**
 * Função Principal de Cálculo
 * @param {Object} inputs - Dados do formulário
 * @returns {Object} - Resultados de Resistência, Serviço e Geometria
 */
function calculateHollowCore(inputs) {
    const { slabType, span, fck, g2, q, strands, topStrands, strandTypeStr, topStrandTypeStr } = inputs;
    
    const section = CATALOG[slabType];
    const strand_inf = STRAND_PROPS[strandTypeStr];
    const strand_sup = STRAND_PROPS[topStrandTypeStr];

    // CONVERSÕES BÁSICAS
    const L = span; // [m]
    // Converte tf/m² (inserido pelo usuário) para kN/m² para facilitar math
    // 1 tf = 10 kN (aproximadamente, no meio da engenharia)
    const g2_kN = g2 * 10; // [kN/m²]
    const q_kN = q * 10;   // [kN/m²]
    const b_m = section.b / 100.0; // 1.20m

    // CARREGAMENTOS (por metro linear de laje de 1.2m)
    const p_g1 = section.g1 * b_m; // kN/m
    const p_g2 = g2_kN * b_m;      // kN/m
    const p_q = q_kN * b_m;        // kN/m
    const p_total = p_g1 + p_g2 + p_q; // kN/m
    const p_calc = (1.4 * p_g1) + (1.4 * p_g2) + (1.4 * p_q); // Combinação ELU simplificada

    // ESFORÇOS SOLICITANTES
    const Msd = (p_calc * L * L) / 8.0; // [kN.m] - Momento Solicitante de Cálculo (Majorado)
    const Vsd = (p_calc * L) / 2.0; // [kN] - Cortante Máximo Solicitante (No Apoio)
    const M_total = (p_total * L * L) / 8.0; // [kN.m] - Momento em Serviço (Rara)
    const M_qp = (p_g1 + p_g2 + 0.3 * p_q) * L * L / 8.0; // [kN.m] - Momento Quase Permanente

    // PROTENSÃO (Inferior)
    const Ap_inf = strands * strand_inf.area; // [mm²]
    // PROTENSÃO (Superior)
    const Ap_sup = topStrands * strand_sup.area; // [mm²]
    
    const fpi_inf = 0.75 * strand_inf.fptk; // Tensão inicial de protensão [MPa]
    const fpi_sup = 0.75 * strand_sup.fptk; // Tensão inicial de protensão [MPa]
    const Pi_inf = (Ap_inf * fpi_inf) / 1000.0; // Força inicial Inferior [kN]
    const Pi_sup = (Ap_sup * fpi_sup) / 1000.0; // Força inicial Superior [kN]
    
    // Perdas assumidas em 20%
    const P_inf_infinity = Pi_inf * 0.8; // [kN]
    const P_sup_infinity = Pi_sup * 0.8; // [kN]
    
    // Posições das cordoalhas
    const yp_inf = 4.0; // [cm] do fundo
    const yp_sup = section.h - 4.0; // [cm] do fundo (4cm do topo)
    
    const ep_inf = section.yb - yp_inf; // Excentricidade da protensão inf [cm] (positivo)
    const ep_sup = section.yb - yp_sup; // Excentricidade da protensão sup [cm] (negativo)

    // TENSÕES NO ESTADO LIMITE DE SERVIÇO (Tempo Infinito)
    // Convenção: Compressão negativa (-), Tração positiva (+)
    
    // Tensão Devida a Protensão Efetiva
    // Força Centrada (A soma das forças)
    const P_total_inf = P_inf_infinity + P_sup_infinity;
    const sigma_p_inf_centro = (-P_total_inf / section.A) * 10.0; // [MPa]
    
    // Fletor da Protensão (Soma dos momentos de protensão das duas camadas)
    // Momento = F * e (+ traciona baixo, - comprime baixo)
    const Mp_inf_fletor = - (P_inf_infinity * ep_inf); // Gira pra comprimir a base
    const Mp_sup_fletor = - (P_sup_infinity * ep_sup); // Como ep_sup é negativo, gira pra tracionar a base
    const Mp_total = Mp_inf_fletor + Mp_sup_fletor; // [kN.cm]
    
    const sigma_p_inf_fletor_inf = (Mp_total / section.Winf) * 10.0; // Base: Momento / W
    const sigma_p_inf_fletor_sup = (-Mp_total / section.Wsup) * 10.0; // Topo: -Momento / W

    // Tensão Devida aos Carregamentos Quase Permanentes
    const M_qp_kN_cm = M_qp * 100; // cm
    const sigma_Mq_inf = (+ M_qp_kN_cm / section.Winf) * 10.0; // Tração na borda inferior
    const sigma_Mq_sup = (- M_qp_kN_cm / section.Wsup) * 10.0; // Compressão na superior

    // Tensão Resultante (ELS-Frequente/Quase Permanente) na Borda Inferior
    const sigma_final_inf = sigma_p_inf_centro + sigma_p_inf_fletor_inf + sigma_Mq_inf;
    // Tensão Resultante na Borda Superior
    const sigma_final_sup = sigma_p_inf_centro + sigma_p_inf_fletor_sup + sigma_Mq_sup;

    // CAPACIDADE RESISTENTE ELU (Flexão)
    const d = section.h - yp_inf; // [cm]
    const fyd = strand_inf.fpyk / 1.15;
    const z = 0.9 * d; // [cm]
    const Mrd = (Ap_inf * fyd * z) / 10000.0; // [kN.m]

    // CAPACIDADE RESISTENTE ELU (Cortante - NBR 6118)
    // VRd1 (Força cortante resistente sem armadura transversal)
    const fctd = (0.21 * Math.pow(fck, 2/3)) / 1.4; // [MPa] Resistência à tração de cálculo
    const tau_Rd = 0.25 * fctd; // [MPa] tensão de cisalhamento resistente
    const bw = section.bw; // [cm] soma das larguras das nervuras
    
    // Tensão de compressão de cálculo na seção devido a protensão
    const Ncp = P_total_inf; // [kN] - assumindo valor constante próximo ao apoio
    const sigma_cp = (Ncp / section.A) * 10.0; // [MPa]
    
    // VRd1 = [tau_Rd * k * (1.2 + 40*rho_1) + 0.15*sigma_cp] * bw * d
    // Simplificando k=1, rho_1=0.01 (taxa de armadura longitudinal padrão em alvéolos vazios sem complementação)
    const VRd1_calc = (tau_Rd * 1.0 * (1.2 + 40 * 0.01) + 0.15 * sigma_cp) * (bw * 10) * (d * 10) / 1000.0; // [kN]
    
    // Fator conservador de segurança / Limite min. prático associado a escorregamento
    const VRd1 = Math.min(VRd1_calc, 0.5 * (bw * 10) * (d * 10) * fctd / 1000.0); // kN

    // FLECHAS
    const Ec = 4760 * Math.sqrt(fck); // [MPa]
    // Contraflecha de protensão (considerando as excentricidades de inf e sup)
    const M_eq_prot = P_inf_infinity * ep_inf + P_sup_infinity * ep_sup; // [kN.cm] Momento estabilizador equivalente
    const defl_prot = - ( (M_eq_prot * L * L * 10000) / (8 * Ec * section.I) ) * 10.0; // [mm]
    // Flecha devida as cargas
    const defl_load = ( (5 * p_total * Math.pow(L, 4) * 1000) / (384 * Ec * section.I * 10) ) * 1000; // [mm]
    // Flecha total
    const defl_total = defl_prot + defl_load;

    return {
        Msd: Msd,
        Mrd: Mrd,
        Vsd: Vsd,
        VRd1: VRd1,
        sigmaInf: sigma_final_inf,
        sigmaSup: sigma_final_sup,
        deflection: defl_total,
        isSafeFlexure: Mrd >= Msd,
        isSafeShear: VRd1 >= Vsd,
        isCracked: sigma_final_inf > 0,
        sectionGeo: {
            ...section,
            yp_inf: yp_inf,
            yp_sup: yp_sup
        }
    };
}
