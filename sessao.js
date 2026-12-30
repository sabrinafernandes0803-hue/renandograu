// ========================================
// CONTROLE DE SESSÃO DO USUÁRIO
// ========================================

(async function iniciarSessao() {

    const painel = document.querySelector("main");
    const aviso = document.querySelector("#aviso");
    const sair = document.querySelector("#sair");

    let encerrando = false;

    // Ocultar o diário
    function fechar() {

        encerrando = true;

        painel.hidden = true;

        document.querySelector("dialog")?.close();

        aviso.hidden = false;

        aviso.textContent = "Encerrando sessão...";
    }

    // Redirecionar para o login
    function login() {

        fechar();

        window.location.replace("login.html");
    }

    // Exibir mensagem de erro
    function falha(texto) {

        painel.hidden = true;

        aviso.hidden = false;

        aviso.textContent = texto;

        const tentar = document.createElement("button");

        tentar.textContent = "Tentar novamente";

        tentar.onclick = () => location.reload();

        const entrar = document.createElement("a");

        entrar.href = "login.html";

        entrar.textContent = "Voltar ao login";

        aviso.append(tentar, entrar);
    }

    // Verificar conexão com o Supabase
    if (typeof clienteSupabase === "undefined") {

        return falha(
            "Confira a internet e o arquivo supabase.js."
        );
    }

    const auth = clienteSupabase.auth;

    // Evitar exibir a página anterior após logout
    window.addEventListener("pagehide", () => {

        painel.hidden = true;

        document.querySelector("dialog")?.close();
    });

    window.addEventListener("pageshow", (evento) => {

        if (evento.persisted) {
            location.reload();
        }
    });

    // Monitorar mudanças na autenticação
    auth.onAuthStateChange((evento, sessao) => {

        if (evento === "SIGNED_OUT") {

            return login();
        }

        if (
            window.usuarioDiario &&
            sessao?.user &&
            sessao.user.id !== window.usuarioDiario
        ) {

            fechar();

            location.reload();
        }
    });

    // ========================================
    // BOTÃO SAIR
    // ========================================

    sair.onclick = async () => {

        if (encerrando) return;

        fechar();

        try {

            const { error } = await auth.signOut({
                scope: "local"
            });

            if (error) throw error;

            login();

        } catch (erro) {

            falha(
                "Não foi possível confirmar a saída. " +
                "Confira sua conexão."
            );
        }
    };

    // ========================================
    // VERIFICAR USUÁRIO CONECTADO
    // ========================================

    try {

        const { data, error } =
            await auth.getSession();

        if (error) throw error;

        // Se não estiver conectado
        if (!data.session) {

            return login();
        }

        // Validar usuário no servidor
        const resposta = await auth.getUser();

        if (encerrando) return;

        if (resposta.error) {

            if ([401, 403].includes(resposta.error.status)) {

                return login();
            }

            throw resposta.error;
        }

        const usuario = resposta.data.user;

        if (!usuario) {

            return login();
        }

        if (usuario.id !== data.session.user.id) {

            return location.reload();
        }

        // Identificação do usuário conectado
        window.usuarioDiario = usuario.id;

        console.log("Usuário autenticado com sucesso!");

        // Carregar as funcionalidades do diário
        const script = document.createElement("script");

        script.src = "diario.js";

        script.onload = () => {

            if (encerrando) return;

            painel.hidden = false;

            aviso.hidden = true;
        };

        script.onerror = () => {

            falha("Verifique o arquivo diario.js.");
        };

        document.body.append(script);

    } catch (erro) {

        falha(
            "Não foi possível validar sua sessão. " +
            "Verifique sua conexão com a internet."
        );

        console.error(erro);
    }

})();