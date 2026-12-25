import {useEffect,useId,useRef,useState} from 'react'
import Icon from './Icon'
export default function CategoryPicker({categories,value,onChange,addCategory,label='Category',allowAll=false}) {
  const [open,setOpen]=useState(false), [query,setQuery]=useState(''), [adding,setAdding]=useState(false), [error,setError]=useState('')
  const wrapper=useRef(null), trigger=useRef(null), list=useRef(null), input=useRef(null)
  const id=useId()
  const options=(allowAll?['',...categories]:categories).filter(c=>(c || 'All categories').toLowerCase().includes(query.trim().toLowerCase()))
  useEffect(()=>{
    if(!open)return
    const outside=e=>{if(!wrapper.current?.contains(e.target))setOpen(false)}
    const escape=e=>{if(e.key==='Escape'){e.preventDefault();setOpen(false);trigger.current?.focus()}}
    document.addEventListener('pointerdown',outside);document.addEventListener('keydown',escape)
    if(window.matchMedia?.('(pointer: fine)').matches)input.current?.focus()
    return ()=>{document.removeEventListener('pointerdown',outside);document.removeEventListener('keydown',escape)}
  },[open])
  const choose=category=>{onChange(category);setOpen(false);trigger.current?.focus()}
  const add=()=>{const result=addCategory(query);if(result.error){setError(result.error);return} choose(result.category)}
  return <div className="category-picker" ref={wrapper}>
    <button ref={trigger} aria-label={label+': '+(value||'All categories')} aria-haspopup="dialog" aria-expanded={open} aria-controls={open?id:undefined} type="button" className="input picker-trigger" onClick={()=>{setQuery('');setAdding(false);setError('');setOpen(!open)}}><span>{value||'All categories'}</span><Icon name="down" size={17}/></button>
    {open&&<div id={id} role="dialog" aria-label={'Choose '+label.toLowerCase()} className="category-panel">
      <label className="search-field"><Icon name="search" size={17}/><input ref={input} type="search" aria-label={adding?'New category name':'Search categories'} placeholder={adding?'e.g. Freelance expenses':'Search categories'} value={query} onChange={e=>{setQuery(e.target.value);setError('')}} onKeyDown={e=>{if(e.key==='Enter'){e.preventDefault();if(adding)add();else if(options.length===1)choose(options[0])}if(e.key==='ArrowDown'){e.preventDefault();list.current?.querySelector('button')?.focus()}}}/></label>
      {adding?<div className="category-create"><button type="button" className="primary-button" onClick={add}>Add category</button><button type="button" className="text-button" onClick={()=>{setAdding(false);setQuery('');setError('')}}>Cancel</button>{error&&<p role="alert" className="error-text">{error}</p>}</div>:<>
        <div className="category-options" ref={list}>{options.length?options.map(c=><button key={c} type="button" aria-pressed={c===value} className={'category-option '+(c===value?'selected':'')} onClick={()=>choose(c)}><span>{c||'All categories'}</span>{c===value&&<Icon name="check" size={17}/>}</button>):<p className="muted small p-3">No matching categories</p>}</div>
        {addCategory&&<button type="button" className="category-add" onClick={()=>{setAdding(true);setError('');input.current?.focus()}}><Icon name="plus" size={17}/> Create custom category</button>}
      </>}
    </div>}
  </div>
}
