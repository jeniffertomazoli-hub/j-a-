import React, { useState, useEffect } from 'react';
import {
  criarCartaAbraQuando,
  buscarCartas,
  editarCartaAbraQuando,
  abrirCarta,
  excluirCarta,
  buscarCartasLixeira,
  restaurarCartaDaLixeira,
  subscribeToTable,
} from '../../lib/supabase';
import { compressImage } from '../../lib/imageUtils';
import { useToast } from '../../context/ToastContext';
import Modal from '../Modal';
import CartaAbertaModal from '../CartaAbertaModal';
import Avatar from '../Avatar';

function formatDataCurta(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

const TITULOS_SUGERIDOS = [
  'Abra quando sentir saudade demais...',
  'Abra quando tiver um dia difícil...',
  'Abra quando não conseguir dormir de madrugada...',
  'Abra quando precisar de um abraço...',
  'Abra no nosso próximo aniversário...',
  'Abra quando estiver triste sem motivo...',
  'Abra quando precisar se lembrar que é amado(a)...',
  'Abra quando ganhar uma conquista nova...',
  'Abra quando bater aquela saudade das nossas risadas...',
  'Abra quando quiser se sentir especial...',
];

export default function CartasTab({ quemSouEu, settings }) {
  const toast = useToast();
  const ehP1 = quemSouEu === 'parceiro1';
  const meuNome = ehP1 ? settings.apelido1 : settings.apelido2;
  const meuEmoji = ehP1 ? settings.emoji1 : settings.emoji2;
  const meuFoto = ehP1 ? settings.foto1 : settings.foto2;

  const [loading, setLoading] = useState(true);
  const [cartas, setCartas] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [statusUpload, setStatusUpload] = useState('');

  // Form state
  const [titulo, setTitulo] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [arquivoFoto, setArquivoFoto] = useState(null);
  const [previewFoto, setPreviewFoto] = useState(null);
  const [showSugestoes, setShowSugestoes] = useState(false);

  // Modais e Prévia
  const [cartaPrevia, setCartaPrevia] = useState(null);
  const [cartaParaEditar, setCartaParaEditar] = useState(null);
  const [editTitulo, setEditTitulo] = useState('');
  const [editMensagem, setEditMensagem] = useState('');
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  const [cartaParaAbrir, setCartaParaAbrir] = useState(null);
  const [cartaRevelada, setCartaRevelada] = useState(null);
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, id: null });
  const [confirmarAberturaModal, setConfirmarAberturaModal] = useState({ isOpen: false, carta: null });
  const [lixeiraModal, setLixeiraModal] = useState({ isOpen: false, cartas: [], loading: false });

  useEffect(() => {
    carregar();
    const unsub = subscribeToTable('cartas_abra_quando', () => carregar());
    return () => unsub();
  }, []);

  async function carregar() {
    try {
      const data = await buscarCartas();
      setCartas(data);
    } catch (err) {
      console.error('Erro ao carregar cartas:', err);
    } finally {
      setLoading(false);
    }
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (file) {
      setArquivoFoto(file);
      setPreviewFoto(URL.createObjectURL(file));
    }
  }

  async function handleSalvarCarta() {
    if (!titulo.trim() || !mensagem.trim()) {
      toast.error('Preencha o título e a mensagem da carta!');
      return;
    }

    setSalvando(true);
    try {
      let fotoUrl = null;

      if (arquivoFoto) {
        setStatusUpload('Comprimindo foto...');
        const compressed = await compressImage(arquivoFoto);
        setStatusUpload('Enviando foto...');
        const { uploadImagemMemoria } = await import('../../lib/supabase');
        fotoUrl = await uploadImagemMemoria(compressed);
      }

      setStatusUpload('Selando a carta com amor...');
      await criarCartaAbraQuando({
        titulo: titulo.trim(),
        mensagem: mensagem.trim(),
        escrita_por: quemSouEu,
        foto_url: fotoUrl,
      });

      setTitulo('');
      setMensagem('');
      setArquivoFoto(null);
      setPreviewFoto(null);
      setShowForm(false);

      toast.love('Carta lacrada com muito amor! 💌 O outro lado pode abrir quando quiser.');
      carregar();
    } catch (err) {
      console.error(err);
      toast.error('Não consegui salvar a carta agora. Tente de novo!');
    } finally {
      setSalvando(false);
      setStatusUpload('');
    }
  }

  async function handleAbrirCarta() {
    const carta = confirmarAberturaModal.carta;
    if (!carta) return;

    try {
      const cartaAtualizada = await abrirCarta(carta.id, quemSouEu);
      setConfirmarAberturaModal({ isOpen: false, carta: null });
      setCartaRevelada(cartaAtualizada);
      carregar();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao abrir a carta.');
    }
  }

  function handleAbrirEdicao(carta) {
    setCartaParaEditar(carta);
    setEditTitulo(carta.titulo || '');
    setEditMensagem(carta.mensagem || '');
  }

  async function handleSalvarEdicao() {
    if (!editTitulo.trim() || !editMensagem.trim()) {
      toast.error('Preencha o título e a mensagem da carta!');
      return;
    }
    setSalvandoEdicao(true);
    try {
      await editarCartaAbraQuando(cartaParaEditar.id, {
        titulo: editTitulo.trim(),
        mensagem: editMensagem.trim(),
      });
      toast.love('Carta atualizada com amor! 💌');
      setCartaParaEditar(null);
      carregar();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao salvar edição da carta.');
    } finally {
      setSalvandoEdicao(false);
    }
  }

  async function handleConfirmDelete() {
    try {
      await excluirCarta(deleteModal.id);
      toast.success('Carta movida para a lixeira (recuperável a qualquer momento)! 🗑️');
      setDeleteModal({ isOpen: false, id: null });
      carregar();
    } catch (err) {
      console.error(err);
      toast.error('Erro ao excluir carta.');
    }
  }

  async function handleAbrirLixeira() {
    setLixeiraModal((prev) => ({ ...prev, isOpen: true, loading: true }));
    try {
      const itens = await buscarCartasLixeira();
      setLixeiraModal({ isOpen: true, cartas: itens, loading: false });
    } catch (e) {
      console.warn('Erro ao abrir lixeira:', e);
      toast.error('Não consegui acessar a lixeira agora.');
      setLixeiraModal((prev) => ({ ...prev, loading: false }));
    }
  }

  async function handleRestaurarCarta(item) {
    try {
      await restaurarCartaDaLixeira(item.lixeiraId, item);
      toast.love(`Carta "${item.titulo}" restaurada com sucesso! 💌`);
      const itens = await buscarCartasLixeira();
      setLixeiraModal({ isOpen: itens.length > 0, cartas: itens, loading: false });
      carregar();
    } catch (e) {
      console.error(e);
      toast.error('Erro ao restaurar carta.');
    }
  }

  if (loading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center">
        <div className="spinner" />
      </div>
    );
  }

  const cartasFechadas = cartas.filter((c) => !c.aberta);
  const cartasAbertas = cartas.filter((c) => c.aberta);

  return (
    <div className="px-3 sm:px-6 pt-4 max-w-2xl mx-auto pb-16 animate-fadeIn w-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <p className="badge-brut bg-pink text-ink text-[10px] sm:text-xs">
            Cartas Secretas 💌
          </p>
          <button
            onClick={handleAbrirLixeira}
            className="badge-brut bg-white text-ink text-[10px] sm:text-xs hover:bg-yellow transition shadow-brutsm flex items-center gap-1 cursor-pointer active:scale-95"
            title="Ver e restaurar cartas apagadas da lixeira"
          >
            🗑️ Lixeira / Restaurar
          </button>
        </div>
        <span className="text-[11px] sm:text-xs font-extrabold text-white/90">
          {settings.apelido1} & {settings.apelido2}
        </span>
      </div>

      <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-white mb-1 leading-tight">
        Abra Quando...
      </h1>
      <p className="text-xs sm:text-sm text-white/80 font-medium mb-4 leading-relaxed">
        Escreva cartas secretas para {settings.apelido1 === meuNome ? settings.apelido2 : settings.apelido1} abrir nos momentos certos 💜
      </p>

      {/* Botão de Nova Carta */}
      <button
        onClick={() => setShowForm((prev) => !prev)}
        className="btn-brut w-full py-3 bg-white text-ink text-xs sm:text-sm font-black mb-5 shadow-brut flex items-center justify-center gap-2 hover:bg-yellow/30 active:scale-98 transition"
      >
        {showForm ? '✕ Fechar' : '💌 Escrever Nova Carta Secreta'}
      </button>

      {/* Formulário */}
      {showForm && (
        <div className="card-brut p-4 mb-6 space-y-3 shadow-brut animate-popIn">
          <div className="flex items-center gap-2">
            <Avatar
              foto={meuFoto}
              emoji={meuEmoji}
              nome={meuNome}
              size="sm"
              corFundo={ehP1 ? 'bg-yellow' : 'bg-pink'}
            />
            <p className="badge-brut bg-yellow text-ink text-[10px]">
              Escrita por {meuNome}
            </p>
          </div>

          {/* Campo de Título com Sugestões */}
          <div className="relative">
            <div className="flex gap-2">
              <input
                value={titulo}
                onChange={(e) => setTitulo(e.target.value)}
                placeholder="Abra quando..."
                className="flex-1 rounded-xl border-3 border-ink px-3 py-2 outline-none bg-white text-xs font-bold placeholder:text-ink/40 shadow-brutsm"
              />
              <button
                type="button"
                onClick={() => setShowSugestoes((v) => !v)}
                className="btn-brut px-3 py-2 bg-yellow text-ink text-[10px] font-black shrink-0"
                title="Sugestões de título"
              >
                💡
              </button>
            </div>

            {showSugestoes && (
              <div className="mt-2 rounded-xl border-3 border-ink bg-white shadow-brut overflow-hidden animate-popIn">
                {TITULOS_SUGERIDOS.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    onClick={() => {
                      setTitulo(sug);
                      setShowSugestoes(false);
                    }}
                    className="w-full text-left px-3 py-2.5 text-[11px] font-bold text-ink hover:bg-yellow/30 border-b border-ink/10 last:border-0 transition"
                  >
                    {sug}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Mensagem */}
          <textarea
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            placeholder={`Escreva com o coração aberto. ${settings.apelido1 === meuNome ? settings.apelido2 : settings.apelido1} vai ler num momento especial...`}
            rows={5}
            className="w-full rounded-xl border-3 border-ink px-3 py-2 outline-none bg-white text-xs font-medium resize-none placeholder:text-ink/40 shadow-brutsm"
          />

          {/* Upload de Foto */}
          <div>
            <label className="block text-[10px] font-black uppercase text-ink/70 mb-1.5">
              Anexar uma foto especial (opcional)
            </label>
            <input
              type="file"
              accept="image/*"
              onChange={handleFileSelect}
              className="w-full text-xs file:mr-3 file:py-1.5 file:px-3 file:rounded-full file:border-2 file:border-ink file:bg-yellow file:text-ink file:font-black file:text-[10px]"
            />
            {previewFoto && (
              <img
                src={previewFoto}
                alt="Prévia"
                className="mt-2.5 w-full max-h-40 object-cover rounded-xl border-3 border-ink shadow-brutsm"
              />
            )}
          </div>

          <button
            onClick={handleSalvarCarta}
            disabled={salvando}
            className="btn-brut w-full py-3 bg-pink text-ink text-xs font-black disabled:opacity-50 shadow-brut"
          >
            {salvando ? statusUpload || 'Lacrando com amor...' : '💌 Lacrar e Enviar a Carta'}
          </button>
        </div>
      )}

      {/* Cartas Fechadas */}
      {cartasFechadas.length > 0 && (
        <div className="mb-6">
          <h2 className="font-display font-extrabold text-white text-base mb-3 flex items-center gap-2">
            🔒 Esperando para serem abertas ({cartasFechadas.length})
          </h2>

          <div className="space-y-3">
            {cartasFechadas.map((carta) => {
              const escritaPorMim = carta.escrita_por === quemSouEu;
              const ehEscritorP1 = carta.escrita_por === 'parceiro1';
              const nomeEscritor = ehEscritorP1 ? settings.apelido1 : settings.apelido2;
              const emojiEscritor = ehEscritorP1 ? settings.emoji1 : settings.emoji2;
              const fotoEscritor = ehEscritorP1 ? settings.foto1 : settings.foto2;

              return (
                <div
                  key={carta.id}
                  className={`card-brut p-4 sm:p-5 shadow-brut relative overflow-hidden transition ${
                    escritaPorMim ? 'bg-white/95' : 'bg-yellow/20'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1.5">
                        <Avatar
                          foto={fotoEscritor}
                          emoji={emojiEscritor}
                          nome={nomeEscritor}
                          size="xs"
                          corFundo={ehEscritorP1 ? 'bg-yellow' : 'bg-pink'}
                        />
                        <span className={`badge-brut text-[10px] sm:text-xs ${escritaPorMim ? 'bg-purple text-ink' : 'bg-pink text-ink'}`}>
                          {escritaPorMim ? 'Você escreveu' : `De ${nomeEscritor}`}
                        </span>
                      </div>

                      <p className="font-display font-bold text-ink text-base sm:text-lg leading-snug pr-2">
                        {escritaPorMim ? (
                          <span className="italic opacity-80">🔒 {carta.titulo}</span>
                        ) : (
                          <>🔒 {carta.titulo}</>
                        )}
                      </p>

                      <p className="text-xs sm:text-sm text-ink/60 font-bold mt-1">
                        Criada em {formatDataCurta(carta.criado_em)}
                      </p>
                    </div>

                    <div className="flex flex-col gap-1.5 shrink-0">
                      {escritaPorMim ? (
                        <>
                          <button
                            onClick={() => setCartaPrevia(carta)}
                            className="btn-brut px-3 sm:px-4 py-1.5 sm:py-2 bg-yellow text-ink text-xs sm:text-sm font-black shadow-brutsm flex items-center justify-center gap-1 hover:scale-102 transition"
                            title="Reler o que você escreveu antes de ser aberta"
                          >
                            👁️ Reler
                          </button>
                          <button
                            onClick={() => handleAbrirEdicao(carta)}
                            className="btn-brut px-3 sm:px-4 py-1.5 sm:py-2 bg-white text-ink text-xs sm:text-sm font-black shadow-brutsm flex items-center justify-center gap-1 hover:bg-yellow/20 transition"
                            title="Editar carta antes de ser aberta"
                          >
                            ✏️ Editar
                          </button>
                        </>
                      ) : (
                        <button
                          onClick={() => setConfirmarAberturaModal({ isOpen: true, carta })}
                          className="btn-brut px-3.5 sm:px-5 py-2 sm:py-2.5 bg-yellow text-ink text-xs sm:text-sm font-black shadow-brutsm hover:scale-102 transition"
                        >
                          Abrir 💌
                        </button>
                      )}
                      <button
                        onClick={() => setDeleteModal({ isOpen: true, id: carta.id })}
                        className="text-ink/40 hover:text-pink text-sm sm:text-base p-1.5 text-center transition hover:scale-110"
                        title="Excluir carta"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cartas Abertas */}
      {cartasAbertas.length > 0 && (
        <div>
          <h2 className="font-display font-extrabold text-white text-base sm:text-lg mb-3 flex items-center gap-2">
            💜 Histórico de Cartas Abertas ({cartasAbertas.length})
          </h2>

          <div className="space-y-3">
            {cartasAbertas.map((carta) => {
              const ehEscritorP1 = carta.escrita_por === 'parceiro1';
              const nomeEscritor = ehEscritorP1 ? settings.apelido1 : settings.apelido2;
              const emojiEscritor = ehEscritorP1 ? settings.emoji1 : settings.emoji2;
              const fotoEscritor = ehEscritorP1 ? settings.foto1 : settings.foto2;

              const ehLeitorP1 = carta.aberta_por === 'parceiro1';
              const nomeLeitor = ehLeitorP1 ? settings.apelido1 : settings.apelido2;

              return (
                <div
                  key={carta.id}
                  className="card-brut p-4 sm:p-5 shadow-brutsm bg-white/90 hover:bg-white transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5 mb-1.5">
                        <Avatar
                          foto={fotoEscritor}
                          emoji={emojiEscritor}
                          nome={nomeEscritor}
                          size="xs"
                          corFundo={ehEscritorP1 ? 'bg-yellow' : 'bg-pink'}
                        />
                        <span className="badge-brut bg-cyan text-ink text-[10px] sm:text-xs">
                          ✉️ Aberta!
                        </span>
                      </div>
                      <p className="font-display font-bold text-ink text-base sm:text-lg leading-snug">
                        {carta.titulo}
                      </p>
                      <p className="text-xs sm:text-sm text-ink/60 font-semibold mt-1">
                        Escrita por {nomeEscritor} · Aberta por {nomeLeitor} em{' '}
                        {formatDataCurta(carta.aberta_em)}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      <button
                        onClick={() => setCartaRevelada(carta)}
                        className="btn-brut px-3.5 sm:px-4 py-2 bg-white text-ink text-xs sm:text-sm font-black shadow-brutsm hover:bg-yellow transition"
                      >
                        Reler 💌
                      </button>
                      <button
                        onClick={() => setDeleteModal({ isOpen: true, id: carta.id })}
                        className="text-ink/40 hover:text-pink text-sm sm:text-base p-1.5 text-center transition hover:scale-110"
                        title="Excluir carta"
                      >
                        🗑️
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Estado vazio */}
      {cartas.length === 0 && !showForm && (
        <div className="card-brut p-8 text-center shadow-brut">
          <p className="text-4xl mb-3">💌</p>
          <p className="text-sm font-bold text-ink/70 leading-relaxed">
            Nenhuma carta escrita ainda. Escreva a primeira carta secreta para{' '}
            {settings.apelido1 === meuNome ? settings.apelido2 : settings.apelido1} abrir no momento certo!
          </p>
        </div>
      )}

      {/* Modal de Confirmação de Abertura */}
      <Modal
        isOpen={confirmarAberturaModal.isOpen}
        onClose={() => setConfirmarAberturaModal({ isOpen: false, carta: null })}
        title="Abrir esta carta?"
        badgeText="Abra Quando..."
        badgeColor="bg-yellow"
        confirmText="Sim, Abrir com Carinho 💌"
        onConfirm={handleAbrirCarta}
        confirmColor="bg-yellow"
      >
        <p>
          Uma vez aberta, a carta não pode ser fechada novamente. Tem certeza que o momento chegou?
        </p>
      </Modal>

      {/* Modal de Revelação da Carta Aberta */}
      <CartaAbertaModal
        carta={cartaRevelada}
        settings={settings}
        nomeQuemAbriu={cartaRevelada?.aberta_por === 'parceiro1' ? settings.apelido1 : settings.apelido2}
        isPrevia={false}
        onClose={() => setCartaRevelada(null)}
      />

      {/* Modal de Prévia pelo Autor (Antes de ser aberta pelo parceiro) */}
      <CartaAbertaModal
        carta={cartaPrevia}
        settings={settings}
        nomeQuemAbriu={cartaPrevia?.escrita_por === 'parceiro1' ? settings.apelido1 : settings.apelido2}
        isPrevia={true}
        onClose={() => setCartaPrevia(null)}
      />

      {/* Modal de Edição de Carta pelo Autor */}
      <Modal
        isOpen={Boolean(cartaParaEditar)}
        onClose={() => setCartaParaEditar(null)}
        title="Editar Carta Secreta ✏️"
        badgeText="Abra Quando..."
        badgeColor="bg-yellow"
        confirmText={salvandoEdicao ? 'Salvando...' : 'Salvar Alterações 💌'}
        onConfirm={handleSalvarEdicao}
        confirmColor="bg-yellow"
      >
        <div className="space-y-3">
          <div>
            <label className="block text-[10px] font-black uppercase text-ink/70 mb-1">
              Título da Carta:
            </label>
            <input
              value={editTitulo}
              onChange={(e) => setEditTitulo(e.target.value)}
              className="w-full rounded-xl border-3 border-ink px-3 py-2 outline-none bg-white text-xs font-bold"
              placeholder="Ex: Abra quando..."
            />
          </div>
          <div>
            <label className="block text-[10px] font-black uppercase text-ink/70 mb-1">
              Mensagem com carinho:
            </label>
            <textarea
              value={editMensagem}
              onChange={(e) => setEditMensagem(e.target.value)}
              rows={6}
              className="w-full rounded-xl border-3 border-ink px-3 py-2 outline-none bg-white text-xs font-medium resize-none"
              placeholder="Sua mensagem sincera..."
            />
          </div>
        </div>
      </Modal>

      {/* Modal de Exclusão */}
      <Modal
        isOpen={deleteModal.isOpen}
        onClose={() => setDeleteModal({ isOpen: false, id: null })}
        title="Excluir Carta"
        badgeText="Atenção"
        badgeColor="bg-pink"
        confirmText="Sim, Mover para Lixeira"
        onConfirm={handleConfirmDelete}
        isDestructive={true}
      >
        <p className="text-sm font-semibold">
          Deseja mover esta carta para a lixeira?
        </p>
        <p className="text-xs text-ink/60 mt-1">
          Ela poderá ser restaurada a qualquer momento tocando no botão <strong>🗑️ Lixeira / Restaurar</strong> no topo da aba.
        </p>
      </Modal>

      {/* Modal Lixeira / Restaurar Cartas */}
      <Modal
        isOpen={lixeiraModal.isOpen}
        onClose={() => setLixeiraModal((prev) => ({ ...prev, isOpen: false }))}
        title="Lixeira de Cartas 🗑️"
        badgeText="Recuperação Segura"
        badgeColor="bg-yellow"
        cancelText="Fechar"
      >
        {lixeiraModal.loading ? (
          <div className="py-8 flex items-center justify-center">
            <div className="spinner" />
          </div>
        ) : lixeiraModal.cartas.length === 0 ? (
          <div className="py-6 text-center text-ink/80 space-y-2">
            <p className="text-4xl">💌</p>
            <p className="text-sm font-black text-ink">Nenhuma carta na lixeira no momento!</p>
            <p className="text-xs text-ink/60">
              Todas as 12 cartas continuam ativas e seguras no histórico do casal.
            </p>
          </div>
        ) : (
          <div className="space-y-3 max-h-[60vh] overflow-y-auto py-1">
            <p className="text-xs text-ink/70 font-semibold mb-1">
              Toque em <strong>Restaurar 💌</strong> para colocar a carta de volta na aba:
            </p>
            {lixeiraModal.cartas.map((c) => (
              <div
                key={c.lixeiraId || c.id}
                className="card-brut p-3.5 bg-white flex items-center justify-between gap-3 shadow-brutsm"
              >
                <div className="min-w-0 flex-1">
                  <span className="badge-brut bg-pink text-ink text-[9px] mb-1">
                    {c.aberta ? '✉️ Aberta' : '🔒 Fechada'}
                  </span>
                  <p className="font-display font-bold text-sm text-ink truncate">
                    {c.titulo || 'Carta sem título'}
                  </p>
                  <p className="text-[11px] text-ink/60 line-clamp-2 mt-0.5">
                    {c.mensagem || '(Sem mensagem)'}
                  </p>
                </div>
                <button
                  onClick={() => handleRestaurarCarta(c)}
                  className="btn-brut px-3 py-1.5 bg-yellow text-ink text-xs font-black shadow-brutsm shrink-0 hover:scale-105 active:scale-95 transition"
                >
                  Restaurar 💌
                </button>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
