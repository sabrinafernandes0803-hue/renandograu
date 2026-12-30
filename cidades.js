// ========================================
// RENAN DO GRAU
// PESQUISA DE CIDADES E COORDENADAS
// ========================================

(() => {

    const buscar = id => document.getElementById(id);

    const pesquisa = buscar("pesquisaCidade");
    const sugestoes = buscar("sugestoesCidades");
    const selecionadas = buscar("cidadesSelecionadas");
    const paradas = buscar("paradas");

    if (!pesquisa || !sugestoes ||
        !selecionadas || !paradas) {

        console.error(
            "Confira os campos de cidades no index.html."
        );

        return;
    }

    let pontos = [];
    let temporizador;
    let versao = 0;
    let substituindo = null;

    // ESTADOS BRASILEIROS

    const estados = {

        "Acre": "AC",
        "Alagoas": "AL",
        "Amapá": "AP",
        "Amazonas": "AM",
        "Bahia": "BA",
        "Ceará": "CE",
        "Distrito Federal": "DF",
        "Espírito Santo": "ES",
        "Goiás": "GO",
        "Maranhão": "MA",
        "Mato Grosso": "MT",
        "Mato Grosso do Sul": "MS",
        "Minas Gerais": "MG",
        "Pará": "PA",
        "Paraíba": "PB",
        "Paraná": "PR",
        "Pernambuco": "PE",
        "Piauí": "PI",
        "Rio de Janeiro": "RJ",
        "Rio Grande do Norte": "RN",
        "Rio Grande do Sul": "RS",
        "Rondônia": "RO",
        "Roraima": "RR",
        "Santa Catarina": "SC",
        "São Paulo": "SP",
        "Sergipe": "SE",
        "Tocantins": "TO"
    };

    // ESTILIZAÇÃO DOS BOTÕES

    const estilo = document.createElement("style");

    estilo.textContent = `

        .cidade-adicionada {
            flex-wrap: wrap;
        }

        .cidade-adicionada button {
            width: auto;
            margin: 0;
            padding: 8px 12px;
            font-size: 13px;
        }

        .cidade-adicionada span {
            flex: 1;
            min-width: 130px;
        }

    `;

    document.head.appendChild(estilo);

    // CRIAR BOTÕES

    function criarBotao(texto, acao) {

        const botao = document.createElement("button");

        botao.type = "button";
        botao.textContent = texto;
        botao.onclick = acao;

        return botao;
    }

    // FECHAR SUGESTÕES

    function fecharSugestoes() {

        clearTimeout(temporizador);

        versao++;

        sugestoes.hidden = true;

        sugestoes.replaceChildren();
    }

    function limparPesquisa() {

        fecharSugestoes();

        pesquisa.value = "";

        substituindo = null;

        pesquisa.placeholder =
            "Digite o nome da cidade...";
    }

    function aviso(texto) {

        sugestoes.textContent = texto;

        sugestoes.hidden = false;
    }

    // MOSTRAR CIDADES SELECIONADAS

    function mostrarCidades() {

        paradas.value = pontos
            .map(ponto => ponto.rotulo)
            .join("; ");

        selecionadas.replaceChildren();

        pontos.forEach((ponto, indice) => {

            const caixa = document.createElement("div");

            caixa.className = "cidade-adicionada";

            const nome = document.createElement("span");

            nome.textContent =

                (indice + 1) + " • " +

                ponto.rotulo +

                (
                    Number.isFinite(ponto.latitude)
                    ? ""
                    : " (sem ponto)"
                );

            caixa.appendChild(nome);

            // MOVER CIDADE PARA CIMA

            if (indice > 0) {

                const subir = criarBotao("↑", () => {

                    limparPesquisa();

                    [
                        pontos[indice],
                        pontos[indice - 1]
                    ] = [
                        pontos[indice - 1],
                        pontos[indice]
                    ];

                    mostrarCidades();
                });

                caixa.appendChild(subir);
            }

            // MOVER CIDADE PARA BAIXO

            if (indice < pontos.length - 1) {

                const descer = criarBotao("↓", () => {

                    limparPesquisa();

                    [
                        pontos[indice],
                        pontos[indice + 1]
                    ] = [
                        pontos[indice + 1],
                        pontos[indice]
                    ];

                    mostrarCidades();
                });

                caixa.appendChild(descer);
            }

            // LOCALIZAR OU SUBSTITUIR CIDADE

            const trocar = criarBotao(

                Number.isFinite(ponto.latitude)
                    ? "Trocar"
                    : "Localizar",

                () => {

                    limparPesquisa();

                    substituindo = indice;

                    pesquisa.value =
                        ponto.rotulo.split(
                            /\\s+[-–—]\\s+/
                        )[0];

                    pesquisa.focus();

                    pesquisa.select();

                    pesquisarCidades();
                }
            );

            // REMOVER CIDADE

            const remover = criarBotao(

                "Remover",

                () => {

                    limparPesquisa();

                    pontos.splice(indice, 1);

                    mostrarCidades();
                }
            );

            caixa.append(trocar, remover);

            selecionadas.appendChild(caixa);
        });
    }

    // PESQUISA AUTOMÁTICA

    function pesquisarCidades() {

        fecharSugestoes();

        const texto = pesquisa.value.trim();

        const token = versao;

        if (!texto) {

            limparPesquisa();

            return;
        }

        if (texto.length < 3) return;

        aviso("Pesquisando cidades...");

        temporizador = setTimeout(async () => {

            try {

                const url =

                    "https://geocoding-api.open-meteo.com/v1/search" +

                    "?countryCode=BR" +

                    "&language=pt" +

                    "&count=30" +

                    "&name=" +

                    encodeURIComponent(texto);

                const resposta = await fetch(url);

                if (!resposta.ok) {

                    throw new Error(
                        "Erro ao pesquisar."
                    );
                }

                const dados = await resposta.json();

                if (token !== versao) return;

                sugestoes.replaceChildren();

                const resultados = dados.results || [];

                resultados.forEach(cidade => {

                    if (
                        !Number.isFinite(cidade.latitude) ||
                        !Number.isFinite(cidade.longitude)
                    ) {
                        return;
                    }

                    if (
                        cidade.feature_code &&
                        !cidade.feature_code.startsWith("PPL")
                    ) {
                        return;
                    }

                    const estado = cidade.admin1 || "";

                    const sigla =
                        estados[estado] || estado;

                    const rotulo = [
                        cidade.name,
                        sigla
                    ].filter(Boolean).join(" - ");

                    const ponto = {

                        rotulo: rotulo,

                        cidade: cidade.name,

                        estado: estado,

                        pais: cidade.country || "Brasil",

                        latitude: cidade.latitude,

                        longitude: cidade.longitude
                    };

                    const botao = criarBotao(

                        "📍 " + rotulo,

                        () => {

                            if (substituindo === null) {

                                pontos.push(ponto);

                            } else {

                                pontos[substituindo] = ponto;
                            }

                            limparPesquisa();

                            mostrarCidades();

                            pesquisa.focus();
                        }
                    );

                    botao.className = "sugestao-cidade";

                    sugestoes.appendChild(botao);
                });

                if (!sugestoes.children.length) {

                    aviso("Nenhuma cidade encontrada.");

                } else {

                    sugestoes.hidden = false;
                }

            } catch (erro) {

                if (token === versao) {

                    aviso(
                        "Erro ao pesquisar. Confira a internet."
                    );
                }

                console.error(erro);
            }

        }, 400);
    }

    pesquisa.addEventListener(
        "input",
        pesquisarCidades
    );

    pesquisa.addEventListener("keydown", evento => {

        if (evento.key === "Escape") {

            limparPesquisa();
        }

        if (evento.key === "Enter") {

            evento.preventDefault();

            const primeiro =
                sugestoes.querySelector("button");

            if (primeiro) primeiro.focus();
        }
    });

    // EVITAR SALVAR UMA PESQUISA INCOMPLETA

    pesquisa.form.addEventListener("submit", evento => {

        if (pesquisa.value.trim()) {

            evento.preventDefault();

            evento.stopImmediatePropagation();

            alert(
                "Selecione uma cidade na lista " +
                "ou pressione ESC para cancelar."
            );

            pesquisa.focus();
        }

    }, true);

    // COMUNICAÇÃO COM O ARQUIVO DIARIO.JS

    window.paradasRDG = {

        abrir(viagem) {

            limparPesquisa();

            const antigas = (viagem?.paradas || "")

                .split(";")

                .map(cidade => cidade.trim())

                .filter(Boolean);

            const salvas =
                Array.isArray(viagem?.paradas_mapa)

                    ? viagem.paradas_mapa

                    : [];

            pontos = antigas.map((rotulo, indice) => {

                if (salvas[indice]?.rotulo === rotulo) {

                    return {
                        ...salvas[indice]
                    };
                }

                return {
                    rotulo: rotulo
                };
            });

            mostrarCidades();
        },

        ler() {

            return pontos.map(ponto => ({
                ...ponto
            }));
        }
    };

    console.log(
        "Pesquisa automática de cidades carregada!"
    );

})();