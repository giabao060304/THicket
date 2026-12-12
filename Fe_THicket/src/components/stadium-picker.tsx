'use client';

import { ArrowDownRight, ArrowUpRight, MapPin, Minus, Plus, RotateCcw, ShoppingCart, Ticket } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import type { CSSProperties, FocusEvent, PointerEvent } from 'react';
import { money, safeImage } from '@/lib/ticketing';
import type { BookingPrice, StadiumLayout, StadiumStand, Team } from '@/lib/ticketing';
import { Crest } from './team-crest';

const palette = ['var(--accent)', '#57d5a5', '#69c8fa', '#b5a1ff', '#ff9f85', '#f18ebc'];
const sectionPalette = ['#ffbc62', '#f39371', '#7dbaf2', '#d3a7f6', '#ef8292'];
const sides = ['south', 'north', 'west', 'east'] as const;
type Side = typeof sides[number];
type ZoneTarget = { anchor: HTMLButtonElement; label: string };
type TooltipPosition = { target: ZoneTarget; x: number; y: number; below: boolean };
const directions: Record<Side, RegExp> = {
  north: /\b(bac|north|top)\b/,
  south: /\b(nam|south|bottom)\b/,
  west: /\b(tay|west|left)\b/,
  east: /\b(dong|east|right)\b/,
};

function location(position: string | null) {
  const normalized = (position ?? '').toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '').replaceAll('đ', 'd');
  return sides.find((side) => directions[side].test(normalized));
}

const natural = new Intl.Collator('vi', { numeric: true });
const count = new Intl.NumberFormat('vi-VN');
const ordered = <T extends { code: string }>(items: T[]) => [...items].sort((a, b) => natural.compare(a.code, b.code));
const standCode = (stand: StadiumStand) => /^KD[A-D]$/i.test(stand.code) ? stand.code.slice(-1).toUpperCase() : stand.code;
const standName = (stand: StadiumStand) => stand.name || 'Khán đài ' + standCode(stand);
const rateKey = (price: BookingPrice) => price.id + '/' + price.ticketType.id;
const zoneStyle = (tint: string) => ({ '--zone-color': tint }) as CSSProperties;

function FootballPitch() {
  return <div className="stadium-track" aria-hidden="true">
    <div className="stadium-pitch">
      <div className="field-lines">
        <span className="field-dot" />
        <span className="field-area field-left" /><span className="field-area field-right" />
        <span className="field-goal field-left" /><span className="field-goal field-right" />
      </div>
    </div>
  </div>;
}

export function StadiumPicker({ layout, selection, canChoose, locked, onChoose, preview = false, homeTeam, cartQuantities }:
  { layout: StadiumLayout; selection: BookingPrice | null; canChoose: boolean; locked: boolean;
    onChoose: (price: BookingPrice) => void; preview?: boolean; homeTeam?: Team; cartQuantities?: ReadonlyMap<string, number> }) {
  const [filter, setFilter] = useState<{ standId: string; sectionId?: string } | null>(null);
  const [zoom, setZoom] = useState(100);
  const [hovered, setHovered] = useState<ZoneTarget | null>(null);
  const [focused, setFocused] = useState<ZoneTarget | null>(null);
  const [tooltip, setTooltip] = useState<TooltipPosition | null>(null);
  const titleId = useId();
  const listId = useId();
  const stage = useRef<HTMLDivElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const target = hovered ?? focused;

  useLayoutEffect(() => {
    const wrapper = stage.current;
    const scroller = viewport.current;
    if (!target || !wrapper || !scroller) return;

    const place = () => {
      const frame = wrapper.getBoundingClientRect();
      const zone = target.anchor.getBoundingClientRect();
      const left = Math.max(zone.left, frame.left);
      const right = Math.min(zone.right, frame.right);
      const top = Math.max(zone.top, frame.top);
      const bottom = Math.min(zone.bottom, frame.bottom);
      if (left >= right || top >= bottom) {
        setTooltip(null);
        return;
      }
      const below = top - frame.top < 46 && frame.bottom - bottom > top - frame.top;
      setTooltip({ target, x: (left + right) / 2 - frame.left, y: (below ? bottom : top) - frame.top, below });
    };

    function dismiss(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setHovered(null);
      setFocused(null);
    }

    place();
    const observer = new ResizeObserver(place);
    observer.observe(wrapper);
    observer.observe(target.anchor);
    scroller.addEventListener('scroll', place, { passive: true });
    document.addEventListener('keydown', dismiss);
    return () => {
      observer.disconnect();
      scroller.removeEventListener('scroll', place);
      document.removeEventListener('keydown', dismiss);
    };
  }, [target, zoom]);

  function zoneEvents(label: string) {
    return {
      onPointerEnter(event: PointerEvent<HTMLButtonElement>) {
        if (event.pointerType !== 'touch') setHovered({ anchor: event.currentTarget, label });
      },
      onPointerLeave() { setHovered(null); },
      onFocus(event: FocusEvent<HTMLButtonElement>) {
        if (event.currentTarget.matches(':focus-visible')) setFocused({ anchor: event.currentTarget, label });
      },
      onBlur() { setFocused(null); },
    };
  }
  const stands = ordered(layout.stands);
  const display = stands.map((stand, index) => ({
    stand, color: palette[index % palette.length],
    side: location(stand.position), forSale: stand.sections.some((section) => section.prices.length > 0 && section.available > 0),
  }));
  const bySide: Record<Side, typeof display> = { north: [], south: [], west: [], east: [] };
  for (const entry of display) {
    if (entry.side) bySide[entry.side].push(entry);
  }
  for (const entry of display) {
    if (entry.side) continue;
    const side = sides.reduce((least, candidate) => bySide[candidate].length < bySide[least].length ? candidate : least);
    bySide[side].push(entry);
  }
  const officialMap = safeImage(layout.layoutUrl);
  const featured = filter?.standId ?? selection?.standId;
  const displayedSection = filter?.sectionId ?? (filter ? undefined : selection?.id);
  const shown = filter ? display.filter(({ stand }) => stand.id === filter.standId) : display;

  function changeFilter(standId: string | null, sectionId?: string) {
    setFilter(standId ? { standId, sectionId } : null);
    if (list.current) list.current.scrollTop = 0;
  }

  function resetZoom() {
    setZoom(100);
    viewport.current?.scrollTo({ top: 0, left: 0 });
  }

  return <div className="stadium-layout">
    <section className="stadium-diagram" aria-labelledby={titleId}>
      <div className="stadium-head">
        <div className="stadium-title">
          <span><MapPin size={19} /></span>
          <div><h3 id={titleId}>{layout.name}</h3>
            <p>{[layout.address, layout.capacity && count.format(layout.capacity) + ' chỗ'].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="stadium-zoom" aria-label="Thu phóng sơ đồ">
          <button type="button" aria-label="Thu nhỏ sơ đồ" disabled={zoom === 100} onClick={() => setZoom(zoom - 25)}><Minus size={19} /></button>
          <button type="button" aria-label="Đặt lại thu phóng" disabled={zoom === 100} onClick={resetZoom}><RotateCcw size={15} /><span>{zoom}%</span></button>
          <button type="button" aria-label="Phóng to sơ đồ" disabled={zoom === 175} onClick={() => setZoom(zoom + 25)}><Plus size={19} /></button>
        </div>
      </div>
      <div className="stadium-stage" ref={stage}>
        <div className="stadium-viewport" ref={viewport}>
          <div className="stadium-canvas" style={{ '--stadium-zoom': zoom / 100 } as CSSProperties} role="group" aria-label="Sơ đồ khán đài quanh sân">
            <FootballPitch />
            {sides.map((side) => <div key={side} className={'stadium-side stadium-side-' + side}>
              {bySide[side].map(({ stand, color, forSale }) => {
                const split = stand.sections.length > 1 && stand.sections.length <= 6;
                const name = standName(stand);
                return <div className={'stadium-block' + (split ? ' stadium-split' : '')} key={stand.id} style={zoneStyle(color)}>
                  <button type="button" aria-label={name} {...zoneEvents(name)}
                    className="stadium-zone" data-tickets={preview ? stand.sections.some(({ homeAudience }) => homeAudience) : forSale && canChoose}
                    aria-controls={listId} aria-pressed={featured === stand.id && !displayedSection}
                    onClick={() => changeFilter(stand.id)}><span>{standCode(stand)}</span></button>
                  {split && <div className="stadium-subzones">
                    {ordered(stand.sections).map((section, index) => {
                      const label = (section.name || 'Khu ' + section.code) + ' · ' + name;
                      return <button key={section.id} type="button" aria-label={label} {...zoneEvents(label)}
                        className="stadium-zone" style={zoneStyle(sectionPalette[index % sectionPalette.length])}
                        data-tickets={preview ? section.homeAudience : section.prices.length > 0 && section.available > 0 && canChoose}
                        aria-controls={listId} aria-pressed={displayedSection === section.id}
                        onClick={() => changeFilter(stand.id, section.id)}><span>{section.code}</span></button>;
                    })}
                  </div>}
                </div>;
              })}
            </div>)}
          </div>
        </div>
        {tooltip && tooltip.target === target && <div className="stadium-tooltip" role="tooltip"
          data-below={tooltip.below} style={{ '--tooltip-x': `${tooltip.x}px`, top: tooltip.y } as CSSProperties}>
          {tooltip.target.label}
        </div>}
      </div>
      <div className="stadium-foot">
        <span>Sơ đồ minh họa bố trí khán đài</span>
        {officialMap && <a href={officialMap} target="_blank" rel="noreferrer">Xem sơ đồ của sân <ArrowUpRight size={14} /></a>}
      </div>
    </section>
    <section className="stadium-tickets" aria-label={preview ? 'Sức chứa theo khu vực' : 'Vé theo khu vực'}>
      <div className="stadium-list-head"><Ticket size={19} /><h3>{preview ? 'Sức chứa theo khu vực' : 'Vé theo khu vực'}</h3></div>
      {stands.length > 0 && <div className="stand-filters" role="group" aria-label="Lọc theo khán đài">
        <button type="button" aria-pressed={filter === null} aria-controls={listId} onClick={() => changeFilter(null)}>Tất cả</button>
        {display.map(({ stand, color }) => <button key={stand.id} type="button" style={zoneStyle(color)}
          aria-pressed={filter?.standId === stand.id} aria-controls={listId} onClick={() => changeFilter(stand.id)}>{standCode(stand)}</button>)}
      </div>}
      <div className="stand-ticket-list" id={listId} ref={list}>
        {!stands.length && <p className="stand-empty">Sân vận động chưa có khán đài.</p>}
        {shown.map(({ stand, color }) => {
          const sections = ordered(stand.sections).filter((section) => !filter?.sectionId || section.id === filter.sectionId);
          const focusedSection = filter?.sectionId ? sections[0]?.code : undefined;
          return <div key={stand.id} className="stand-group" style={zoneStyle(color)}>
            <h4><i />{standName(stand)}{focusedSection && ' · Khu ' + focusedSection}
              {stand.capacity !== null && <small>{count.format(stand.capacity)} chỗ</small>}</h4>
            {sections.flatMap(({ prices, ...section }) => prices.length ? prices.map((rate) => {
              const option = { ...rate, ...section, standId: stand.id, standName: standName(stand) };
              const selected = selection !== null && rateKey(option) === rateKey(selection);
              const sectionName = section.name && section.name !== section.code ? section.code + ' · ' + section.name : section.code;
              const inCart = cartQuantities?.get(rateKey(option)) ?? 0;
              if (homeTeam) return <article className="stand-rate stand-cart-rate" key={rateKey(option)}>
                <Crest team={homeTeam} home />
                <span><strong>{sectionName}</strong><small>{standName(stand)} · {rate.ticketType.name}</small><b>{money(rate.price)}</b>
                  <small>{canChoose && (section.available > 0 ? 'Còn ' + count.format(section.available) + ' vé' : 'Khu vực hiện không có vé')}</small></span>
                <button className="stand-cart-add" type="button" aria-label={'Thêm vé khu ' + section.code + ' vào giỏ'}
                  title={locked ? 'Đang cập nhật giỏ hàng' : !canChoose ? 'Hiện không thể thêm vé' : section.available > 0 ? 'Thêm vào giỏ' : 'Khu vực hiện không có vé'}
                  disabled={!canChoose || locked || section.available <= 0}
                  onClick={() => onChoose(option)}>
                  <ShoppingCart size={18} aria-hidden="true" />{inCart > 0 && <span>{inCart}</span>}
                </button>
              </article>;
              return <button className="stand-rate" key={rateKey(option)} type="button" aria-pressed={selected}
                disabled={!canChoose || locked || section.available <= 0} onClick={() => onChoose(option)}>
                <span><strong>{sectionName}</strong><small>{rate.ticketType.name}
                  {canChoose ? section.available > 0 ? ' · Còn ' + count.format(section.available) + ' vé' : ' · Hết vé hoặc chưa mở bán' : ''}</small></span>
                <b>{money(rate.price)}</b>
                <ArrowDownRight size={17} aria-hidden="true" />
              </button>;
            }) : [<div key={section.id} className="stand-rate zone-unpriced">
              <span><strong>{section.code}</strong><small>{section.capacity === null ? 'Chưa nhập sức chứa' : count.format(section.capacity) + ' chỗ'}</small></span>
              {section.homeAudience === false ? <small>Khu đội khách</small> : !preview && <small>Chưa mở bán</small>}
            </div>])}
          </div>;
        })}
      </div>
    </section>
  </div>;
}
