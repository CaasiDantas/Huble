import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";

const FORMAS_PAGAMENTO = ["Dinheiro", "PIX", "Cartão de crédito", "Cartão de débito"];

export default function Vendas({ empresaId, agendamento = null, onClose = null, onUpdate = null }) {
  const [produtos, setProdutos] = useState([]);
  const [itens, setItens] = useState([]);
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [clienteNome, setClienteNome] = useState(agendamento?.cliente_nome || "");
  const [saving, setSaving] = useState(false);
  const [vendas, setVendas] = useState([]);
  const [view, setView] = useState(agendamento ? "pdv" : "lista");
  const [showPDV, setShowPDV] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => { loadProdutos(); loadVendas(); }, []);

  async function loadProdutos() {
    const { data } = await supabase.from("produtos").select("*")
      .eq("empresa_id", empresaId).gt("quantidade", 0).order("nome");
    setProdutos(data || []);
  }

  async function loadVendas() {
    const { data } = await supabase.from("vendas").select("*, venda_itens(*)")
      .eq("empresa_id", empresaId).order("criado_em", { ascending: false });
    setVendas(data || []);
  }

  function addItem(produto) {
    const existing = itens.find(i => i.produto_id === produto.id);
    if (existing) {
      if (existing.quantidade >= produto.quantidade) return;
      setItens(itens.map(i => i.produto_id === produto.id
        ? { ...i, quantidade: i.quantidade + 1, subtotal: (i.quantidade + 1) * i.preco_unit }
        : i
      ));
    } else {
      setItens([...itens, {
        produto_id: produto.id,
        produto_nome: produto.nome,
        quantidade: 1,
        preco_unit: parseFloat(produto.preco),
        subtotal: parseFloat(produto.preco),
        estoque_max: produto.quantidade,
      }]);
    }
  }

  function removeItem(produto_id) {
    setItens(itens.filter(i => i.produto_id !== produto_id));
  }

  function updateQtd(produto_id, qtd) {
    if (qtd <= 0) { removeItem(produto_id); return; }
    setItens(itens.map(i => i.produto_id === produto_id
      ? { ...i, quantidade: Math.min(qtd, i.estoque_max), subtotal: Math.min(qtd, i.estoque_max) * i.preco_unit }
      : i
    ));
  }

  const total = itens.reduce((acc, i) => acc + i.subtotal, 0);

  async function handleFinalizar() {
    if (itens.length === 0) return;
    setSaving(true);

    const { data: venda } = await supabase.from("vendas").insert({
      empresa_id: empresaId,
      agendamento_id: agendamento?.id || null,
      cliente_nome: clienteNome || null,
      forma_pagamento: formaPagamento,
      total,
    }).select().single();

    if (venda) {
      await supabase.from("venda_itens").insert(
        itens.map(i => ({
          venda_id: venda.id,
          produto_id: i.produto_id,
          produto_nome: i.produto_nome,
          quantidade: i.quantidade,
          preco_unit: i.preco_unit,
          subtotal: i.subtotal,
        }))
      );

      // Dá baixa no estoque
      for (const item of itens) {
        const produto = produtos.find(p => p.id === item.produto_id);
        if (produto) {
          await supabase.from("produtos").update({
            quantidade: produto.quantidade - item.quantidade
          }).eq("id", item.produto_id);
        }
      }

      setItens([]);
      setClienteNome("");
      setFormaPagamento("PIX");
      await loadVendas();
      await loadProdutos();
      if (onUpdate) onUpdate();
      if (onClose) onClose();
      else setView("lista");
    }
    setSaving(false);
  }

  const filteredProdutos = produtos.filter(p =>
    p.nome.toLowerCase().includes(search.toLowerCase())
  );

  const totalVendas = vendas.reduce((acc, v) => acc + parseFloat(v.total || 0), 0);

  // PDV Modal ou inline
  const PDVContent = (
    <div style={{display:"flex",gap:"1.5rem",height:"100%",flexWrap:"wrap"}}>
      {/* Lista de produtos */}
      <div style={{flex:2,minWidth:280}}>
        <input className="search-input" placeholder="Buscar produto..."
          value={search} onChange={e=>setSearch(e.target.value)}
          style={{marginBottom:"1rem",width:"100%"}} />
        <div style={{display:"flex",flexDirection:"column",gap:"0.5rem",maxHeight:380,overflowY:"auto"}}>
          {filteredProdutos.length === 0 ? (
            <div className="empty-state">Nenhum produto disponível.</div>
          ) : filteredProdutos.map(p => (
            <div key={p.id} onClick={() => addItem(p)}
              style={{padding:"0.75rem 1rem",borderRadius:"var(--radius-sm)",border:"1px solid var(--border)",background:"var(--bg2)",cursor:"pointer",display:"flex",justifyContent:"space-between",alignItems:"center",transition:"all 0.15s"}}
              onMouseEnter={e=>e.currentTarget.style.borderColor="var(--accent)"}
              onMouseLeave={e=>e.currentTarget.style.borderColor="var(--border)"}>
              <div>
                <div style={{fontWeight:600,fontSize:"0.875rem"}}>{p.nome}</div>
                <div style={{fontSize:"0.72rem",color:"var(--text-muted)"}}>{p.quantidade} em estoque</div>
              </div>
              <div style={{fontWeight:700,color:"var(--accent)"}}>R$ {parseFloat(p.preco).toFixed(2)}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Carrinho */}
      <div style={{flex:1,minWidth:240,display:"flex",flexDirection:"column",gap:"1rem"}}>
        <div>
          <p style={{fontSize:"0.72rem",fontWeight:600,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:"0.5rem"}}>Cliente (opcional)</p>
          <input placeholder="Nome do cliente..." value={clienteNome}
            onChange={e=>setClienteNome(e.target.value)}
            style={{width:"100%",padding:"0.5rem 0.75rem",border:"1px solid var(--border)",borderRadius:"var(--radius-sm)",fontFamily:"var(--font-body)",fontSize:"0.835rem",background:"var(--bg)",color:"var(--text)"}} />
        </div>

        <div style={{flex:1}}>
          <p style={{fontSize:"0.72rem",fontWeight:600,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:"0.5rem"}}>Itens</p>
          {itens.length === 0 ? (
            <div style={{textAlign:"center",padding:"2rem",color:"var(--text-muted)",fontSize:"0.835rem",border:"1px dashed var(--border)",borderRadius:"var(--radius-sm)"}}>
              Clique nos produtos para adicionar
            </div>
          ) : (
            <div style={{display:"flex",flexDirection:"column",gap:"0.5rem",maxHeight:200,overflowY:"auto"}}>
              {itens.map(i => (
                <div key={i.produto_id} style={{display:"flex",alignItems:"center",gap:"0.5rem",fontSize:"0.825rem"}}>
                  <span style={{flex:1,fontWeight:500}}>{i.produto_nome}</span>
                  <div style={{display:"flex",alignItems:"center",gap:"0.25rem"}}>
                    <button onClick={()=>updateQtd(i.produto_id, i.quantidade-1)}
                      style={{width:22,height:22,borderRadius:4,border:"1px solid var(--border)",background:"var(--bg)",cursor:"pointer",fontSize:"0.9rem",display:"flex",alignItems:"center",justifyContent:"center"}}>−</button>
                    <span style={{minWidth:20,textAlign:"center"}}>{i.quantidade}</span>
                    <button onClick={()=>updateQtd(i.produto_id, i.quantidade+1)}
                      style={{width:22,height:22,borderRadius:4,border:"1px solid var(--border)",background:"var(--bg)",cursor:"pointer",fontSize:"0.9rem",display:"flex",alignItems:"center",justifyContent:"center"}}>+</button>
                  </div>
                  <span style={{minWidth:60,textAlign:"right",fontWeight:600}}>R$ {i.subtotal.toFixed(2)}</span>
                  <button onClick={()=>removeItem(i.produto_id)}
                    style={{color:"var(--red)",background:"none",border:"none",cursor:"pointer",fontSize:"1rem",padding:0}}>×</button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <p style={{fontSize:"0.72rem",fontWeight:600,color:"var(--text-muted)",textTransform:"uppercase",letterSpacing:"0.05em",marginBottom:"0.5rem"}}>Pagamento</p>
          <div style={{display:"flex",gap:"0.4rem",flexWrap:"wrap"}}>
            {FORMAS_PAGAMENTO.map(f => (
              <button key={f} className={`filter-btn ${formaPagamento===f?"active":""}`}
                onClick={()=>setFormaPagamento(f)} style={{fontSize:"0.72rem"}}>
                {f}
              </button>
            ))}
          </div>
        </div>

        <div style={{borderTop:"1px solid var(--border)",paddingTop:"1rem"}}>
          <div style={{display:"flex",justifyContent:"space-between",marginBottom:"1rem"}}>
            <span style={{fontWeight:600}}>Total</span>
            <span style={{fontWeight:700,fontSize:"1.25rem",color:"var(--accent)"}}>R$ {total.toFixed(2)}</span>
          </div>
          <button className="btn-primary" style={{width:"100%"}} onClick={handleFinalizar}
            disabled={saving||itens.length===0}>
            {saving?<span className="btn-loader"/>:"Finalizar venda"}
          </button>
          {onClose && (
            <button className="btn-secondary" style={{width:"100%",marginTop:"0.5rem"}} onClick={onClose}>
              Cancelar
            </button>
          )}
        </div>
      </div>
    </div>
  );

  // Se for chamado de um agendamento, retorna só o PDV
  if (agendamento) return (
    <div className="panel" style={{marginTop:"1.5rem"}}>
      <h3 className="panel-title" style={{marginBottom:"1.5rem"}}>Finalizar atendimento — {agendamento.cliente_nome}</h3>
      {PDVContent}
    </div>
  );

  return (
    <div className="dash-content">
      <div className="stats-grid" style={{gridTemplateColumns:"repeat(3,1fr)"}}>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot blue"/>Total de vendas</p>
          <p className="stat-value">{vendas.length}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot green"/>Receita total</p>
          <p className="stat-value">R$ {totalVendas.toFixed(2)}</p>
        </div>
        <div className="stat-card">
          <p className="stat-label"><span className="stat-label-dot purple"/>Ticket médio</p>
          <p className="stat-value">R$ {vendas.length > 0 ? (totalVendas/vendas.length).toFixed(2) : "0.00"}</p>
        </div>
      </div>

      {view === "lista" && (
        <div className="panel" style={{marginTop:"1.5rem"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.5rem"}}>
            <h3 className="panel-title" style={{margin:0}}>Histórico de vendas</h3>
            <button className="btn-primary" onClick={()=>setView("pdv")}>+ Nova venda</button>
          </div>
          {vendas.length === 0 ? (
            <div className="empty-state">Nenhuma venda registrada ainda.</div>
          ) : (
            <table className="data-table">
              <thead><tr><th>Cliente</th><th>Itens</th><th>Pagamento</th><th>Total</th><th>Data</th></tr></thead>
              <tbody>
                {vendas.map(v => (
                  <tr key={v.id}>
                    <td><strong>{v.cliente_nome || "—"}</strong></td>
                    <td style={{color:"var(--text-muted)"}}>{v.venda_itens?.length || 0} item(s)</td>
                    <td><span className="badge badge-green">{v.forma_pagamento}</span></td>
                    <td><strong style={{color:"var(--accent)"}}>R$ {parseFloat(v.total).toFixed(2)}</strong></td>
                    <td style={{color:"var(--text-muted)",fontSize:"0.78rem"}}>
                      {new Date(v.criado_em).toLocaleString("pt-BR",{day:"2-digit",month:"2-digit",hour:"2-digit",minute:"2-digit"})}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {view === "pdv" && (
        <div className="panel" style={{marginTop:"1.5rem"}}>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:"1.5rem"}}>
            <h3 className="panel-title" style={{margin:0}}>Nova venda</h3>
            <button className="btn-secondary" onClick={()=>setView("lista")}>← Voltar</button>
          </div>
          {PDVContent}
        </div>
      )}
    </div>
  );
}
