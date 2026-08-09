import { useState, useEffect } from "react";
import { Trash2 } from "lucide-react";
import { supabase } from "../../lib/supabase";

export default function Estoque({ empresaId, onUpdate }) {
  const [produtos, setProdutos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [showBaixa, setShowBaixa] = useState(null);
  const [showConfirmDelete, setShowConfirmDelete] = useState(null);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ nome:"", quantidade:"", preco:"" });
  const [qtdBaixa, setQtdBaixa] = useState(1);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [baixas, setBaixas] = useState([]);
  const [showHistorico, setShowHistorico] = useState(false);

  const [vendaItens, setVendaItens] = useState([]);

  useEffect(() => { loadProdutos(); loadBaixas(); loadVendaItens(); }, []);

  async function loadProdutos() {
    const { data } = await supabase.from("produtos").select("*")
      .eq("empresa_id", empresaId).order("criado_em", { ascending: false });
    setProdutos(data || []);
    setLoading(false);
  }

  async function loadBaixas() {
    const { data } = await supabase.from("baixas_estoque").select("*")
      .eq("empresa_id", empresaId).order("criado_em", { ascending: false }).limit(50);
    setBaixas(data || []);
  }

  async function loadVendaItens() {
    const { data: vendas } = await supabase.from("vendas").select("id").eq("empresa_id", empresaId);
    if (!vendas || vendas.length === 0) return;
    const vendaIds = vendas.map(v => v.id);
    const { data } = await supabase.from("venda_itens").select("*").in("venda_id", vendaIds);
    setVendaItens(data || []);
  }

  function openNew() {
    setEditando(null);
    setForm({ nome:"", quantidade:"", preco:"" });
    setShowForm(true);
  }

  function openEdit(produto) {
    setEditando(produto.id);
    setForm({ nome:produto.nome, quantidade:produto.quantidade, preco:produto.preco });
    setShowForm(true);
  }

  async function handleSave() {
    if (!form.nome||!form.quantidade||!form.preco) return;
    setSaving(true);
    if (editando) {
      await supabase.from("produtos").update({
        nome:form.nome, quantidade:parseInt(form.quantidade), preco:parseFloat(form.preco),
      }).eq("id", editando);
    } else {
      await supabase.from("produtos").insert({
        empresa_id:empresaId, nome:form.nome,
        quantidade:parseInt(form.quantidade), preco:parseFloat(form.preco),
      });
    }
    await loadProdutos(); onUpdate?.(); setShowForm(false); setSaving(false);
  }

  async function handleDelete() {
    if (!showConfirmDelete) return;
    await supabase.from("produtos").delete().eq("id", showConfirmDelete.id);
    await loadProdutos(); onUpdate?.();
    setShowConfirmDelete(null);
  }

  async function handleBaixa() {
    if (!showBaixa || qtdBaixa <= 0) return;
    const novaQtd = showBaixa.quantidade - qtdBaixa;
    if (novaQtd < 0) return;
    setSaving(true);
    const valorBaixa = qtdBaixa * parseFloat(showBaixa.preco);

    await supabase.from("produtos").update({ quantidade: novaQtd }).eq("id", showBaixa.id);
    await supabase.from("baixas_estoque").insert({
      empresa_id: empresaId,
      produto_id: showBaixa.id,
      produto_nome: showBaixa.nome,
      quantidade: qtdBaixa,
      preco_unit: parseFloat(showBaixa.preco),
      valor_total: valorBaixa,
    });

    await loadProdutos(); await loadBaixas(); onUpdate?.();
    setShowBaixa(null); setQtdBaixa(1); setSaving(false);
  }

  const filtered = produtos.filter(p => p.nome.toLowerCase().includes(search.toLowerCase()));
  const totalValor = produtos.reduce((acc,p) => acc+(p.quantidade*parseFloat(p.preco)), 0);
  const totalBaixasValor = baixas.reduce((acc,b) => acc+parseFloat(b.valor_total||0), 0);

  // Total vendido por produto (baixas manuais + vendas PDV)
  const vendidoMap = {};
  baixas.forEach(b => {
    const key = b.produto_id;
    if (!key) return;
    if (!vendidoMap[key]) vendidoMap[key] = { qtd: 0, valor: 0 };
    vendidoMap[key].qtd += b.quantidade;
    vendidoMap[key].valor += parseFloat(b.valor_total || 0);
  });
  vendaItens.forEach(vi => {
    const key = vi.produto_id;
    if (!key) return;
    if (!vendidoMap[key]) vendidoMap[key] = { qtd: 0, valor: 0 };
    vendidoMap[key].qtd += vi.quantidade;
    vendidoMap[key].valor += parseFloat(vi.subtotal || 0);
  });

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{gridTemplateColumns:"repeat(4,1fr)"}}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue"/>Total de itens</p>
          <p className="stat-value">{produtos.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green"/>Unidades em estoque</p>
          <p className="stat-value">{produtos.reduce((a,p)=>a+p.quantidade,0)}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot purple"/>Valor em estoque</p>
          <p className="stat-value">R$ {totalValor.toFixed(2)}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot red"/>Total em baixas</p>
          <p className="stat-value">R$ {totalBaixasValor.toFixed(2)}</p>
        </div>
      </div>

      <div className="panel" style={{marginTop:"1.5rem"}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.5rem",flexWrap:"wrap",gap:"1rem"}}>
          <h3 className="panel-title" style={{margin:0}}>Produtos</h3>
          <div style={{display:"flex",gap:"0.75rem",alignItems:"center",flexWrap:"wrap"}}>
            <input className="search-input" placeholder="Buscar produto..."
              value={search} onChange={e=>setSearch(e.target.value)} />
            <button className="btn-secondary" style={{whiteSpace:"nowrap"}} onClick={()=>setShowHistorico(true)}>
              Histórico de baixas
            </button>
            <button className="btn-primary" style={{whiteSpace:"nowrap"}} onClick={openNew}>+ Novo produto</button>
          </div>
        </div>

        {loading ? (
          <div style={{textAlign:"center",padding:"3rem"}}><div className="loader"/></div>
        ) : filtered.length===0 ? (
          <div className="empty-state">{search?"Nenhum produto encontrado.":"Nenhum produto cadastrado ainda!"}</div>
        ) : (
          <table className="data-table">
            <thead><tr><th>Produto</th><th>Quantidade</th><th>Preço unit.</th><th>Total estoque</th><th>Total vendido</th><th>Ações</th></tr></thead>
            <tbody>
              {filtered.map(p=>{
                const v = vendidoMap[p.id];
                return (
                <tr key={p.id}>
                  <td><strong>{p.nome}</strong></td>
                  <td>
                    <span className={`badge ${p.quantidade===0?"badge-red":p.quantidade<=5?"badge-yellow":"badge-green"}`}>
                      {p.quantidade} un.
                    </span>
                  </td>
                  <td>R$ {parseFloat(p.preco).toFixed(2)}</td>
                  <td><strong>R$ {(p.quantidade*parseFloat(p.preco)).toFixed(2)}</strong></td>
                  <td>
                    {v ? (
                      <div>
                        <div style={{fontWeight:600,color:"var(--green)"}}>{v.qtd} un.</div>
                        <div style={{fontSize:"0.75rem",color:"var(--text-muted)"}}>R$ {v.valor.toFixed(2)}</div>
                      </div>
                    ) : <span style={{color:"var(--text-faint)",fontSize:"0.8rem"}}>—</span>}
                  </td>
                  <td>
                    <div style={{display:"flex",gap:"0.5rem",flexWrap:"wrap"}}>
                      <button className="btn-action edit" onClick={()=>openEdit(p)}>Editar</button>
                      <button className="btn-action edit"
                        style={{background:"var(--yellow-bg)",color:"var(--yellow)",borderColor:"#fcd34d"}}
                        onClick={()=>{setShowBaixa(p);setQtdBaixa(1);}}>
                        Dar baixa
                      </button>
                      <button className="btn-action delete" onClick={()=>setShowConfirmDelete(p)}>Remover</button>
                    </div>
                  </td>
                </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modal novo/editar produto */}
      {showForm && (
        <div className="modal-overlay" onClick={()=>setShowForm(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 className="modal-title">{editando?"Editar produto":"Novo produto"}</h3>
            <div className="field"><label>Nome do produto</label>
              <input placeholder="Ex: Soro fisiológico" value={form.nome}
                onChange={e=>setForm({...form,nome:e.target.value})} /></div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:"1rem"}}>
              <div className="field"><label>Quantidade</label>
                <input type="number" placeholder="0" value={form.quantidade}
                  onChange={e=>setForm({...form,quantidade:e.target.value})} /></div>
              <div className="field"><label>Preço (R$)</label>
                <input type="number" step="0.01" placeholder="0.00" value={form.preco}
                  onChange={e=>setForm({...form,preco:e.target.value})} /></div>
            </div>
            <div style={{display:"flex",gap:"1rem",marginTop:"0.5rem"}}>
              <button className="btn-secondary" onClick={()=>setShowForm(false)} style={{flex:1}}>Cancelar</button>
              <button className="btn-primary" onClick={handleSave} disabled={saving} style={{flex:1}}>
                {saving?<span className="btn-loader"/>:editando?"Salvar alterações":"Adicionar"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal dar baixa */}
      {showBaixa && (
        <div className="modal-overlay" onClick={()=>setShowBaixa(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()}>
            <h3 className="modal-title">Dar baixa no estoque</h3>
            <div style={{background:"var(--bg3)",borderRadius:"var(--radius-sm)",padding:"1rem",fontSize:"0.85rem",marginBottom:"1rem"}}>
              <div className="panel-row"><span>Produto</span><strong>{showBaixa.nome}</strong></div>
              <div className="panel-row"><span>Preço unit.</span><strong>R$ {parseFloat(showBaixa.preco).toFixed(2)}</strong></div>
              <div className="panel-row" style={{border:"none"}}><span>Em estoque</span><strong>{showBaixa.quantidade} un.</strong></div>
            </div>
            <div className="field">
              <label>Quantidade a dar baixa</label>
              <input type="number" min="1" max={showBaixa.quantidade} value={qtdBaixa}
                onChange={e=>setQtdBaixa(parseInt(e.target.value)||1)} />
            </div>
            {qtdBaixa > 0 && qtdBaixa <= showBaixa.quantidade && (
              <div style={{background:"var(--yellow-bg)",border:"1px solid #fcd34d",borderRadius:"var(--radius-sm)",padding:"0.875rem 1rem",fontSize:"0.835rem",display:"flex",flexDirection:"column",gap:"0.35rem"}}>
                <div style={{display:"flex",justifyContent:"space-between"}}>
                  <span style={{color:"var(--yellow)"}}>Valor da baixa</span>
                  <strong style={{color:"var(--yellow)"}}>R$ {(qtdBaixa * parseFloat(showBaixa.preco)).toFixed(2)}</strong>
                </div>
                <div style={{display:"flex",justifyContent:"space-between"}}>
                  <span style={{color:"var(--yellow)"}}>Restará em estoque</span>
                  <strong style={{color:"var(--yellow)"}}>{showBaixa.quantidade - qtdBaixa} un.</strong>
                </div>
              </div>
            )}
            <div style={{display:"flex",gap:"1rem",marginTop:"1rem"}}>
              <button className="btn-secondary" onClick={()=>setShowBaixa(null)} style={{flex:1}}>Cancelar</button>
              <button className="btn-primary" onClick={handleBaixa}
                disabled={saving||qtdBaixa<=0||qtdBaixa>showBaixa.quantidade} style={{flex:1}}>
                {saving?<span className="btn-loader"/>:"Confirmar baixa"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal confirmar exclusão */}
      {showConfirmDelete && (
        <div className="modal-overlay" onClick={()=>setShowConfirmDelete(null)}>
          <div className="modal" onClick={e=>e.stopPropagation()} style={{maxWidth:400}}>
            <div style={{textAlign:"center",padding:"0.5rem 0"}}>
              <div style={{
                width:48, height:48, borderRadius:"50%",
                background:"var(--red-bg)", color:"var(--red)",
                display:"flex", alignItems:"center", justifyContent:"center",
                margin:"0 auto 0.75rem",
              }}>
                <Trash2 size={22} strokeWidth={2.2} />
              </div>
              <h3 className="modal-title" style={{textAlign:"center",marginBottom:"0.5rem"}}>Remover produto?</h3>
              <p style={{color:"var(--text-muted)",fontSize:"0.85rem",lineHeight:1.6}}>
                Você está prestes a remover <strong style={{color:"var(--text)"}}>{showConfirmDelete.nome}</strong>. Esta ação não pode ser desfeita.
              </p>
            </div>
            <div style={{display:"flex",gap:"0.75rem",marginTop:"0.5rem"}}>
              <button className="btn-secondary" onClick={()=>setShowConfirmDelete(null)} style={{flex:1}}>Cancelar</button>
              <button onClick={handleDelete}
                style={{flex:1,background:"var(--red)",color:"white",border:"none",borderRadius:"var(--radius-sm)",padding:"0.625rem 1.25rem",fontFamily:"var(--font-body)",fontSize:"0.875rem",fontWeight:500,cursor:"pointer"}}>
                Sim, remover
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal histórico de baixas */}
      {showHistorico && (
        <div className="modal-overlay" onClick={()=>setShowHistorico(false)}>
          <div className="modal" onClick={e=>e.stopPropagation()} style={{maxWidth:580,maxHeight:"80vh",overflow:"hidden",display:"flex",flexDirection:"column"}}>
            <h3 className="modal-title">Histórico de baixas</h3>
            <div style={{overflowY:"auto",flex:1}}>
              {baixas.length===0 ? (
                <div className="empty-state">Nenhuma baixa registrada ainda.</div>
              ) : (
                <table className="data-table">
                  <thead><tr><th>Produto</th><th>Qtd</th><th>Preço unit.</th><th>Valor total</th><th>Data</th></tr></thead>
                  <tbody>
                    {baixas.map(b=>(
                      <tr key={b.id}>
                        <td><strong>{b.produto_nome}</strong></td>
                        <td>{b.quantidade} un.</td>
                        <td>R$ {parseFloat(b.preco_unit||0).toFixed(2)}</td>
                        <td><strong style={{color:"var(--red)"}}>R$ {parseFloat(b.valor_total||0).toFixed(2)}</strong></td>
                        <td style={{color:"var(--text-muted)",fontSize:"0.78rem"}}>
                          {new Date(b.criado_em).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
            <div style={{paddingTop:"1rem",borderTop:"1px solid var(--border)",marginTop:"0.5rem",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
              <span style={{fontSize:"0.85rem",color:"var(--text-muted)"}}>
                Total consumido: <strong style={{color:"var(--text)"}}>R$ {totalBaixasValor.toFixed(2)}</strong>
              </span>
              <button className="btn-secondary" onClick={()=>setShowHistorico(false)}>Fechar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
