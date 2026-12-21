// Prime solo prepara la ficha. El cliente revisa la presentación y confirma en la tienda.
(() => {
  'use strict';
  const byId = key => document.getElementById(key);
  const present = value => value != null && value !== '';
  function commercialLength(raw, value) {
    const values = window.MPAdvisor?.lengths?.(raw) || [];
    // El selector de premium-quote conserva exactamente los decimales de la publicación.
    return values.find(s => Number(s) === Number(value)) || null;
  }

  function open(product, input = {}) {
    const config = window.MPI_CMS_ACTIVE;
    const modal = byId('detailModal');
    if (!config || !modal || !input || !Number.isSafeInteger(product?.id) ||
        (present(input.id) && input.id !== product.id) ||
        document.querySelector('.modal.open,dialog[open],.mpi-digital-viewer.open,#mpiBookPreview.open') ||
        window.MPI_MODULES_ACTIVE?.catalog === false || config.visibility?.sections?.catalogo === false ||
        config.sections?.some(s => s.key === 'catalogo' && s.visible === false)) return false;

    // No resolver la familia otra vez. Esa vista agrupa productos con identificadores distintos.
    const live = config.products?.find(item => item.id === product.id);
    const p = products.find(item => item.id === product.id);
    if (!p || !live || live.published === false || live.visible === false || live.mergedInto || live.name !== product.name ||
        live.category !== product.category || live.subcategory !== product.subcategory ||
        p.name !== live.name || p.cat !== live.category || p.sub !== live.subcategory ||
        !config.categories?.some(c => c.name === live.category && c.visible !== false)) return false;

    const {qty, length, color, preset} = input;
    if (present(preset) && (!Number.isSafeInteger(preset) || preset < 0)) return false;
    if (present(length) && (!['string','number'].includes(typeof length) ||
        !/^\d+(?:\.\d+)?$/.test(String(length)) || !(+length > 0 && +length <= 1000000))) return false;
    if (present(color) && typeof color !== 'string') return false;
    const supplied = [qty, length, color, preset].some(present);
    if (present(qty) && (window.MPI_MODULES_ACTIVE?.quotes_sales === false || config.visibility?.cart === false)) return false;
    const matches = [];
    for (const [index, row] of getDetailPresets(p).entries()) {
      if (present(preset) && index !== preset) continue;
      const variant = live.presets?.[index];
      if (variant?.published === false || variant?.visible === false) continue;
      if (present(qty) && !validQuoteQty(qty, defaultUnit(p, row))) continue;
      const selected = present(length) ? commercialLength(row.length, length) : null;
      if (present(length) && !selected) continue;
      const colors = row.colors?.length ? row.colors : p.colors;
      if (present(color) && !colors?.includes(color)) continue;
      matches.push({index, selected, unit:defaultUnit(p, row)});
    }
    if (!matches.length || (matches.length > 1 && (present(length) || present(color) ||
        (present(qty) && matches.some(match => match.unit !== matches[0].unit))))) return false;
    const {index, selected} = matches[0];
    if (supplied && live !== product) {
      // El panel pudo cambiar la variante después de generar la respuesta del chat.
      const before = product.presets?.[index], now = live.presets?.[index];
      if (['model','format','thickness','width','usefulWidth','length','unit','price','label']
        .some(key => before?.[key] !== now?.[key])) return false;
    }
    const state = newDetailState(p, index);
    if (selected) state.length = selected;
    if (present(qty)) state.qty = qty;
    // La paleta de la tienda depende del índice de presentación, incluso en la primera apertura.
    const previous = detailFormState;
    detailFormState = state;
    const palette = detailColors(p);
    if (present(color) && !palette.includes(color)) {
      detailFormState = previous;
      return false;
    }
    detailId = p.id;
    detailPhoto = 0;
    detailColor = state.color = color || palette[0] || 'No aplica';
    renderDetail();
    showProductPanel('gallery', false);
    openModal('detailModal');
    return true;
  }

  window.MPPrimeProduct = Object.freeze({open});
})();
