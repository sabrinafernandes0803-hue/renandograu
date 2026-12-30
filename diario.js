// ========================================
// RENAN DO GRAU
// DIÁRIO DE VIAGENS NA NUVEM
// ========================================

(() => {

    "use strict";

    const usuario = window.usuarioDiario;

    if (!usuario) {
        throw new Error("Usuário não autenticado.");
    }

    const banco = clienteSupabase;

    const storage =
        banco.storage.from("fotos-viagens");

    const buscar = seletor =>
        document.querySelector(seletor);

    const formulario = buscar("form");

    let viagens = [];

    let fotos = [];

    let editando = null;

    let ocupado = false;

    let pronto = false;

    const campos = [
        "titulo",
        "dia",
        "paradas",
        "grupo",
        "relato",
        "km"
    ];

    // FUNÇÕES AUXILIARES

    function mensagem(texto) {

        buscar("#message").textContent = texto;
    }

    function verificar(resultado) {

        if (resultado.error) {
            throw resultado.error;
        }

        return resultado.data;
    }

    function elemento(tag, texto, classe) {

        const item = document.createElement(tag);

        if (texto) item.textContent = texto;

        if (classe) item.className = classe;

        return item;
    }

    function botao(texto, acao) {

        const item = elemento("button", texto);

        item.type = "button";

        item.onclick = acao;

        return item;
    }

    function numero(valor) {

        return Number(valor).toLocaleString("pt-BR", {

            maximumFractionDigits: 1
        });
    }

    async function executar(acao) {

        if (ocupado) return;

        ocupado = true;

        const controles = [
            ...document.querySelectorAll(
                "input, button, textarea, select"
            )
        ].filter(item => !item.disabled);

        controles.forEach(item => {

            item.disabled = true;
        });

        try {

            await acao();

        } catch (erro) {

            console.error(erro);

            mensagem("Erro ao realizar a operação.");

            alert(erro.message);

        } finally {

            ocupado = false;

            controles.forEach(item => {

                item.disabled = false;
            });

            buscar("#add").disabled = !pronto;

            buscar("#export").disabled = !pronto;

            buscar("#import").disabled = !pronto;
        }
    }

    async function verificarUsuario() {

        const dados = verificar(

            await banco.auth.getUser()
        );

        if (dados.user?.id !== usuario) {

            throw new Error(
                "Sessão alterada. Faça login novamente."
            );
        }
    }

    // ========================================
    // CARREGAR FOTOGRAFIAS
    // ========================================

    async function listarFotos(id) {

        const pasta = usuario + "/" + id;

        const lista = [];

        let inicio = 0;

        while (true) {

            const arquivos = verificar(

                await storage.list(pasta, {

                    limit: 100,

                    offset: inicio,

                    sortBy: {
                        column: "name",
                        order: "asc"
                    }
                })
            );

            arquivos.forEach(arquivo => {

                if (arquivo.id) {

                    lista.push(
                        pasta + "/" + arquivo.name
                    );
                }
            });

            if (arquivos.length < 100) break;

            inicio += 100;
        }

        return lista;
    }

    // ========================================
    // CARREGAR VIAGENS
    // ========================================

    async function carregarViagens() {

        pronto = false;

        mensagem("Carregando suas aventuras...");

        const lista = [];

        let inicio = 0;

        while (true) {

            const dados = verificar(

                await banco

                    .from("viagens")

                    .select("*")

                    .eq("usuario_id", usuario)

                    .order("id")

                    .range(inicio, inicio + 99)
            );

            if (!dados.length) break;

            for (const viagem of dados) {

                lista.push({

                    id: viagem.id,

                    titulo: viagem.titulo,

                    dia: viagem.data_viagem || "",

                    paradas: viagem.paradas || "",

                    paradas_mapa:
                        viagem.paradas_mapa || [],

                    grupo: viagem.companhia || "",

                    relato: viagem.descricao || "",

                    km: String(
                        viagem.quilometragem ?? ""
                    ),

                    photos:
                        await listarFotos(viagem.id)
                });
            }

            inicio += dados.length;
        }

        viagens = lista;

        pronto = true;

        mostrarViagens();

        mensagem("✅ Diário conectado ao Supabase!");
    }

    // ========================================
    // CONVERSÃO DE IMAGENS
    // ========================================

    function lerFoto(arquivo) {

        return new Promise((resolve, reject) => {

            const leitor = new FileReader();

            leitor.onload = () => {

                resolve(leitor.result);
            };

            leitor.onerror = () => {

                reject(leitor.error);
            };

            leitor.readAsDataURL(arquivo);
        });
    }

    function validarFoto(arquivo) {

        const formatos = [

            "image/jpeg",
            "image/png",
            "image/webp",
            "image/gif",
            "image/avif"
        ];

        if (!formatos.includes(arquivo.type)) {

            throw new Error(
                "Formato de imagem não permitido."
            );
        }

        if (arquivo.size > 15 * 1024 * 1024) {

            throw new Error(
                "Cada foto deve ter até 15 MB."
            );
        }
    }

    // ========================================
    // MOSTRAR IMAGENS
    // ========================================

    function criarFoto(origem, descricao) {

        const imagem = document.createElement("img");

        imagem.alt = descricao;

        imagem.loading = "lazy";

        const abrir = botao("", () => {

            if (!imagem.src) return;

            buscar("#full").src = imagem.src;

            buscar("#full").alt = descricao;

            buscar("dialog").showModal();
        });

        abrir.className = "thumb";

        abrir.appendChild(imagem);

        if (origem.startsWith("data:image/")) {

            imagem.src = origem;

        } else {

            storage.download(origem)

                .then(resultado => {

                    const arquivo = verificar(resultado);

                    return lerFoto(arquivo);
                })

                .then(url => {

                    imagem.src = url;
                })

                .catch(erro => {

                    imagem.alt = "Erro ao carregar foto";

                    console.error(erro);
                });
        }

        return abrir;
    }

    // ========================================
    // ESTATÍSTICAS
    // ========================================

    function estatisticas() {

        const quilometros = viagens.reduce(

            (total, viagem) =>

                total + Number(viagem.km || 0),

            0
        );

        const totalFotos = viagens.reduce(

            (total, viagem) =>

                total + viagem.photos.length,

            0
        );

        buscar("#count").textContent =
            viagens.length;

        buscar("#km").textContent =
            numero(quilometros);

        buscar("#pics").textContent =
            totalFotos;
    }

    // ========================================
    // HISTÓRICO DE VIAGENS
    // ========================================

    function mostrarViagens() {

        estatisticas();

        const pesquisa = buscar("#search")

            .value

            .trim()

            .toLowerCase();

        const memoria = buscar("#mem");

        memoria.replaceChildren();

        const resultado = viagens.filter(viagem => {

            const texto = [

                viagem.titulo,

                viagem.paradas,

                viagem.relato,

                viagem.grupo

            ].join(" ").toLowerCase();

            return texto.includes(pesquisa);
        });

        resultado.sort((a, b) =>

            b.dia.localeCompare(a.dia)
        );

        if (!resultado.length) {

            memoria.appendChild(

                elemento(

                    "p",

                    viagens.length

                        ? "Nenhuma viagem encontrada."

                        : "Registre sua primeira aventura!"
                )
            );

            return;
        }

        resultado.forEach(viagem => {

            const card = elemento("article");

            const data = viagem.dia

                ? viagem.dia.split("-").reverse().join("/")

                : "";

            const informacoes = [

                data,

                viagem.grupo,

                viagem.km !== ""

                    ? numero(viagem.km) + " km"

                    : ""

            ].filter(Boolean).join(" • ");

            card.append(

                elemento("small", informacoes),

                elemento("h2", viagem.titulo),

                elemento("p", viagem.paradas),

                elemento("p", viagem.relato)
            );

            const galeria = elemento(
                "div",
                "",
                "grid"
            );

            viagem.photos.forEach((foto, indice) => {

                galeria.appendChild(

                    criarFoto(

                        foto,

                        viagem.titulo +
                        " - Foto " +
                        (indice + 1)
                    )
                );
            });

            const botoes = elemento(
                "div",
                "",
                "row"
            );

            const editar = botao(

                "Editar",

                () => abrirFormulario(viagem)
            );

            const excluir = botao(

                "Excluir",

                () => executar(

                    () => excluirViagem(viagem)
                )
            );

            const mapa = botao(

                "Ver no mapa",

                () => {

                    window.location.href =

                        "mapa.html?viagem=" +

                        encodeURIComponent(viagem.id);
                }
            );

            botoes.append(editar, mapa, excluir);

            card.append(galeria, botoes);

            memoria.appendChild(card);
        });
    }

    // ========================================
    // ABRIR FORMULÁRIO
    // ========================================

    function abrirFormulario(viagem = null) {

        if (ocupado || !pronto) return;

        if (!window.paradasRDG) {

            alert("Confira o arquivo cidades.js.");

            return;
        }

        formulario.reset();

        if (viagem) {

            campos.forEach(campo => {

                formulario.elements[campo].value =
                    viagem[campo];
            });
        }

        window.paradasRDG.abrir(viagem);

        buscar("form h1").textContent =

            viagem ? "Editar viagem" : "Nova viagem";

        fotos = viagem

            ? [...viagem.photos]

            : [];

        editando = {

            id: viagem?.id || crypto.randomUUID(),

            salva: Boolean(viagem),

            originais: [...fotos]
        };

        mostrarFotos();

        formulario.hidden = false;

        buscar("#home").hidden = true;

        buscar("nav").hidden = true;

        window.scrollTo(0, 0);
    }

    // ========================================
    // FECHAR FORMULÁRIO
    // ========================================

    function fecharFormulario() {

        formulario.hidden = true;

        buscar("#home").hidden = false;

        buscar("nav").hidden = false;

        fotos = [];

        editando = null;

        buscar("#preview").replaceChildren();

        buscar("#viagens").scrollIntoView();
    }

    // ========================================
    // PRÉ-VISUALIZAÇÃO DAS FOTOS
    // ========================================

    function mostrarFotos() {

        const area = buscar("#preview");

        area.replaceChildren();

        fotos.forEach((foto, indice) => {

            const caixa = elemento("div");

            const imagem = criarFoto(

                foto,

                "Foto " + (indice + 1)
            );

            const remover = botao(

                "Retirar foto",

                () => {

                    if (ocupado) return;

                    fotos.splice(indice, 1);

                    mostrarFotos();
                }
            );

            caixa.append(imagem, remover);

            area.appendChild(caixa);
        });
    }

    formulario.elements.fotos.onchange = () => {

        executar(async () => {

            const arquivos = [

                ...formulario.elements.fotos.files
            ];

            formulario.elements.fotos.value = "";

            arquivos.forEach(validarFoto);

            for (const arquivo of arquivos) {

                fotos.push(await lerFoto(arquivo));
            }

            mostrarFotos();
        });
    };

    // ========================================
    // SALVAR VIAGEM NO SUPABASE
    // ========================================

    async function salvarViagem(viagem, estado) {

        if (!viagem.titulo.trim()) {

            throw new Error(
                "Informe o nome da viagem."
            );
        }

        if (

            !Number.isFinite(Number(viagem.km)) ||

            Number(viagem.km) < 0

        ) {

            throw new Error(
                "Quilometragem inválida."
            );
        }

        const dados = {

            titulo: viagem.titulo,

            data_viagem: viagem.dia || null,

            paradas: viagem.paradas,

            paradas_mapa:

                Array.isArray(viagem.paradas_mapa)

                    ? viagem.paradas_mapa

                    : [],

            quilometragem:

                viagem.km === ""

                    ? null

                    : Number(viagem.km),

            companhia: viagem.grupo,

            descricao: viagem.relato
        };

        if (!estado.salva) {

            verificar(

                await banco

                    .from("viagens")

                    .insert({

                        ...dados,

                        id: estado.id,

                        usuario_id: usuario,

                        publica: false
                    })

                    .select("id")

                    .single()
            );

            estado.salva = true;

        } else {

            verificar(

                await banco

                    .from("viagens")

                    .update(dados)

                    .eq("id", estado.id)

                    .eq("usuario_id", usuario)

                    .select("id")

                    .single()
            );
        }

        // SALVAR FOTOS

        try {

            for (
                let i = 0;
                i < viagem.photos.length;
                i++
            ) {

                const foto = viagem.photos[i];

                if (!foto.startsWith("data:image/")) {
                    continue;
                }

                const resposta = await fetch(foto);

                const arquivo = await resposta.blob();

                validarFoto(arquivo);

                const extensao =
                    arquivo.type.split("/")[1];

                const caminho =

                    usuario + "/" +

                    estado.id + "/" +

                    crypto.randomUUID() +

                    "." + extensao;

                verificar(

                    await storage.upload(

                        caminho,

                        arquivo,

                        {
                            contentType: arquivo.type,
                            upsert: false
                        }
                    )
                );

                viagem.photos[i] = caminho;
            }

            const removidas = estado.originais.filter(

                foto => !viagem.photos.includes(foto)
            );

            if (removidas.length) {

                verificar(

                    await storage.remove(removidas)
                );
            }

            estado.originais = [...viagem.photos];

        } catch (erro) {

            throw new Error(

                "A viagem foi salva, mas houve um erro " +

                "com as fotos. Tente salvar novamente. " +

                erro.message
            );
        }
    }

    // ========================================
    // BOTÃO SALVAR
    // ========================================

    formulario.onsubmit = evento => {

        evento.preventDefault();

        executar(async () => {

            await verificarUsuario();

            const viagem = {

                photos: fotos,

                paradas_mapa:
                    window.paradasRDG.ler()
            };

            for (const campo of campos) {

                viagem[campo] =

                    formulario.elements[campo]

                        .value.trim();
            }

            await salvarViagem(viagem, editando);

            buscar("#search").value = "";

            fecharFormulario();

            await carregarViagens();

            mensagem(
                "✅ Viagem e paradas salvas com sucesso!"
            );
        });
    };

    // ========================================
    // EXCLUIR VIAGEM
    // ========================================

    async function excluirViagem(viagem) {

        const confirmar = confirm(

            "Deseja excluir a viagem " +

            viagem.titulo +

            " e todas as fotos? Essa ação é permanente."
        );

        if (!confirmar) return;

        await verificarUsuario();

        const arquivos =
            await listarFotos(viagem.id);

        if (arquivos.length) {

            verificar(

                await storage.remove(arquivos)
            );
        }

        verificar(

            await banco

                .from("viagens")

                .delete()

                .eq("id", viagem.id)

                .eq("usuario_id", usuario)

                .select("id")

                .single()
        );

        await carregarViagens();

        mensagem("Viagem excluída.");
    }

    // ========================================
    // FOTO DE PERFIL LOCAL
    // ========================================

    const chavePerfil = localStorage.getItem(
        "foto-perfil-" + usuario
    )
        ? "foto-perfil-" + usuario
        : "rdg-perfil-" + usuario;

    function mostrarPerfil() {

        const foto = localStorage.getItem(
            chavePerfil
        );

        if (foto) {

            buscar(".avatar").style.backgroundImage =
                "url(" + foto + ")";

            buscar(".avatar").textContent = "";
        }
    }

    buscar("#avatar").onchange = evento => {

        executar(async () => {

            const arquivo = evento.target.files[0];

            if (!arquivo) return;

            validarFoto(arquivo);

            const imagem = await lerFoto(arquivo);

            localStorage.setItem(
                chavePerfil,
                imagem
            );

            mostrarPerfil();

            mensagem("Foto de perfil atualizada.");
        });
    };

    // ========================================
    // EXPORTAR BACKUP
    // ========================================

    buscar("#export").onclick = () => {

        executar(async () => {

            await verificarUsuario();

            mensagem("Preparando cópia...");

            const itens = [];

            for (const viagem of viagens) {

                const copia = {

                    ...viagem,

                    photos: []
                };

                for (const caminho of viagem.photos) {

                    const arquivo = verificar(

                        await storage.download(caminho)
                    );

                    copia.photos.push(

                        await lerFoto(arquivo)
                    );
                }

                itens.push(copia);
            }

            const avatar = localStorage.getItem(
                chavePerfil
            );

            if (avatar) {

                itens.push({

                    id: "avatar",

                    photos: [avatar]
                });
            }

            if (!itens.length) {

                throw new Error(
                    "Nenhum registro para exportar."
                );
            }

            const arquivo = new Blob(

                [

                    JSON.stringify({

                        diario: 2,

                        items: itens
                    })
                ],

                {
                    type: "application/json"
                }
            );

            const url = URL.createObjectURL(arquivo);

            const link = elemento("a");

            link.href = url;

            link.download = "backup-renandograu.json";

            link.click();

            setTimeout(() => {

                URL.revokeObjectURL(url);

            }, 30000);

            mensagem("✅ Backup preparado!");
        });
    };

    // ========================================
    // IMPORTAR BACKUP
    // ========================================

    buscar("#import").onchange = evento => {

        executar(async () => {

            const arquivo = evento.target.files[0];

            evento.target.value = "";

            if (!arquivo) return;

            const dados = JSON.parse(

                await arquivo.text()
            );

            if (

                dados.diario !== 2 ||

                !Array.isArray(dados.items)

            ) {

                throw new Error("Backup inválido.");
            }

            if (!confirm(

                "Importar viagens para sua conta?"

            )) return;

            await verificarUsuario();

            const existentes = new Set(

                viagens.map(viagem => viagem.id)
            );

            let quantidade = 0;

            try {

                for (const item of dados.items) {

                    if (

                        !Array.isArray(item.photos) ||

                        !item.photos.every(foto =>

                            typeof foto === "string" &&

                            /^data:image\/(jpeg|png|webp|gif|avif);base64,[A-Za-z0-9+/=]+$/i.test(foto)
                        )

                    ) {

                        throw new Error(
                            "Backup com fotos inválidas."
                        );
                    }

                    if (item.id === "avatar") {

                        if (item.photos[0]) {

                            localStorage.setItem(

                                chavePerfil,

                                item.photos[0]
                            );

                            mostrarPerfil();
                        }

                        continue;
                    }

                    if (existentes.has(item.id)) {
                        continue;
                    }

                    if (

                        !/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(item.id) ||

                        !campos.every(campo =>

                            typeof item[campo] === "string"
                        )

                    ) {

                        throw new Error(
                            "Viagem inválida no backup."
                        );
                    }

                    await salvarViagem(item, {

                        id: item.id,

                        salva: false,

                        originais: []
                    });

                    existentes.add(item.id);

                    quantidade++;
                }

            } finally {

                await carregarViagens();
            }

            mensagem(

                "✅ " + quantidade +

                " viagem(ns) importada(s)."
            );
        });
    };

    // ========================================
    // EVENTOS DOS BOTÕES
    // ========================================

    buscar("#add").onclick = () => {

        abrirFormulario();
    };

    buscar("#back").onclick = () => {

        fecharFormulario();

        executar(carregarViagens);
    };

    buscar("#search").oninput = mostrarViagens;

    buscar("#close").onclick = () => {

        buscar("dialog").close();
    };

    const atualizar = botao(

        "Atualizar viagens",

        () => executar(carregarViagens)
    );

    buscar("#message").after(atualizar);

    const rodape = buscar("footer");

    const textoRodape =
        rodape.lastElementChild || rodape;

    textoRodape.textContent =

        "Viagens e fotos armazenadas no Supabase. " +

        "A foto de perfil permanece neste navegador.";

    // INICIALIZAÇÃO

    mostrarPerfil();

    executar(carregarViagens);

})();