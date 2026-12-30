// Configurações do Supabase
const SUPABASE_URL = "https://rdkazedlxfgbjbpfkuch.supabase.co";

const SUPABASE_KEY = "sb_publishable_SYtFHC_AXah7U-gTTfjD3w_4W0ZQDv6";

// Inicializar conexão
const clienteSupabase = window.supabase.createClient(
    SUPABASE_URL,
    SUPABASE_KEY
);

// Testar comunicação com o Supabase
async function testarConexao() {
    try {
        const resposta = await fetch(
            `${SUPABASE_URL}/auth/v1/settings`,
            {
                headers: {
                    apikey: SUPABASE_KEY
                }
            }
        );

        if (!resposta.ok) {
            throw new Error(`Erro HTTP ${resposta.status}`);
        }

        console.log("✅ Conexão com Supabase realizada com sucesso!");

    } catch (erro) {
        console.error("❌ Erro na conexão:", erro.message);
    }
}

testarConexao();