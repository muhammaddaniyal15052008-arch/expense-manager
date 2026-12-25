import {useEffect,useId,useRef,useState} from 'react'
import {createPortal} from 'react-dom'
import {anchorPanel} from '../utils/anchoredPanel'
import Icon from './Icon'
export default function CategoryPicker({categories,value,onChange,addCategory,label='Category',allowAll=false,disabled=false}) {
  const [open,setOpen]=useState(false), [query,setQuery]=useState(''), [adding,setAdding]=useState(false), [error,setError]=useState(''),[pending,setPending]=useState(false)
  const trigger=useRef(null), panel=useRef(null), input=useRef(null)
  const id=useId()
  const options=(allowAll?['',...categories]:categories).filter(c=>(c || 'All categories').toLowerCase().includes(query.trim().toLowerCase()))
  const close=(focus=false)=>{setOpen(false);if(focus)trigger.current?.focus()}
  useEffect(()=>{
    if(!open)return
    const stopPositioning=anchorPanel(()=>trigger.current,()=>panel.current)
    const outside=e=>{if(!trigger.current?.contains(e.target)&&!panel.current?.contains(e.target))setOpen(false)}
    const escape=e=>{if(e.key==='Escape'){e.preventDefault();setOpen(false);trigger.current?.focus()}}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
    if(window.matchMedia?.('(pointer: fine)').matches)input.current?.focus()
    return ()=>{stopPositioning();document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[open])
  const choose=category=>{onChange(category);close(true)}
  const add=async()=>{if(pending)return;setPending(true);setError('');try{const result=await addCategory(query);if(result.error){setError(result.error);return}choose(result.category)}catch(err){setError(err?.message||'Category could not be saved.')}finally{setPending(false)}}
  const moveFocus=e=>{
    if(!['ArrowDown','ArrowUp','Home','End'].includes(e.key)||adding)return
    if(e.target===input.current&&['Home','End'].includes(e.key))return
    const choices=[...panel.current.querySelectorAll('.category-option')]
    if(!choices.length)return
    e.preventDefault()
    const index=choices.indexOf(document.activeElement)
    const next=e.key==='Home'?0:e.key==='End'?choices.length-1
      :e.key==='ArrowDown'?(index+1)%choices.length:index<=0?choices.length-1:index-1
    choices[next].focus()
  }
  return <div className="category-picker">
    <button ref={trigger} aria-label={label+': '+(value||'All categories')} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} type="button" disabled={disabled||pending} className="input picker-trigger" onClick={()=>{setQuery('');setAdding(false);setError('');setOpen(!open)}}><span>{value||'All categories'}</span><Icon name="down" size={17}/></button>
    {open&&createPortal(<div ref={panel} id={id} role="dialog" aria-label={'Choose '+label.toLowerCase()} className="category-panel" onKeyDown={moveFocus} style={{visibility:'hidden'}}>
      <div className="category-panel-heading"><h3>{adding?'New category':'Choose category'}</h3><button className="icon-button" type="button" aria-label="Close category picker" disabled={pending} onClick={()=>close(true)}><Icon name="close" size={16}/></button></div>
      <label className="search-field"><Icon name="search" size={17}/><input ref={input} type="search" aria-label={adding?'New category name':'Search categories'} disabled={pending} placeholder={adding?'e.g. Freelance expenses':'Search categories'} value={query} onChange={e=>{setQuery(e.target.value);setError('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(adding)add();else if(options.length===1)choose(options[0])}}}/></label>
      {adding?<div className="category-create"><button type="button" className="primary-button" disabled={pending} onClick={add}>{pending?'Saving…':'Add category'}</button><button type="button" className="text-button" disabled={pending} onClick={()=>{setAdding(false);setQuery('');setError('')}}>Cancel</button>{error&&<p role="alert" className="error-text">{error}</p>}</div>:<>
        <div className="category-options">{options.length?options.map(c=><button key={c} type="button" aria-pressed={c===value} className={'category-option '+(c===value?'selected':'')} onClick={()=>choose(c)}><span>{c||'All categories'}</span>{c===value&&<Icon name="check" size={17}/>}</button>):<p className="muted small p-3">No matching categories</p>}</div>
        {addCategory&&<button type="button" className="category-add" onClick={()=>{setAdding(true);setError('');input.current?.focus()}}><Icon name="plus" size={17}/> Create custom category</button>}
      </>}
    </div>,document.body)}
  </div>
}
