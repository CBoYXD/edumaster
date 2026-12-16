import React from 'react';
import { ArrowRight, Users, X } from 'lucide-react';
import type { WorldConfig } from '../data/topics';
import type { SessionType } from '../types/curriculum';
import { Modal } from './Modal';
import { WorldArt } from './worldArt';

export const SESSION_MODES: Array<{ id: SessionType; label: string; desc: string }> = [
  {
    id: 'timed',
    label: 'Забіг на час',
    desc: '10 завдань із реальною дією режиму після кожної відповіді + фаза Боса',
  },
  {
    id: 'training',
    label: 'Тренування SRS',
    desc: 'Повторення слабких формул та інтерактивні дії без обмеження часу',
  },
  {
    id: 'survival',
    label: 'Виживання',
    desc: 'Нескінченний потік формул і міні-ігор до 3 помилок',
  },
];

interface ModePlayPanelProps {
  world: WorldConfig;
  sessionType: SessionType;
  onSessionTypeChange: (type: SessionType) => void;
  onStart: () => void;
  onOpenTeamLobby: () => void;
  onClose: () => void;
}

/** The chosen mode, one session choice and the way to start: a bottom sheet on phones, a side panel beside them. */
export const ModePlayPanel: React.FC<ModePlayPanelProps> = ({
  world,
  sessionType,
  onSessionTypeChange,
  onStart,
  onOpenTeamLobby,
  onClose,
}) => (
  <Modal label={world.name} onClose={onClose} className="ui-mode-panel" closeOnBackdrop>
    <div style={{ '--c': world.accentHex } as React.CSSProperties} className="contents">
      <div className="ui-mode-art ui-mode-panel-art">
        <WorldArt world={world} />
        <button
          type="button"
          onClick={onClose}
          aria-label="Закрити"
          className="ui-icon-btn absolute right-2 top-2 !bg-page"
        >
          <X className="h-[18px] w-[18px]" aria-hidden="true" />
        </button>
      </div>

      <div className="ui-mode-panel-body">
        <h2 className="ui-title text-[1.625rem] tracking-[0.02em]">{world.name}</h2>
        <p className="ui-mode-sub">{world.subtitle}</p>
        <p className="mt-2.5 text-sm leading-normal">{world.tagline}</p>
        <p className="mt-2 text-xs text-ink-2">Додаткова механіка: {world.mechanicSecondary}</p>

        <p id="session-type-label" className="ui-label mt-4 mb-2 !text-[11px]">
          Офлайн-сесія (єдиний офлайн-рейтинг)
        </p>
        <div role="radiogroup" aria-labelledby="session-type-label" className="ui-seg">
          {SESSION_MODES.map(({ id, label }) => (
            <label key={id}>
              <input
                type="radio"
                name="session-type"
                value={id}
                checked={sessionType === id}
                onChange={() => onSessionTypeChange(id)}
              />
              {label}
            </label>
          ))}
        </div>
        {/* All three descriptions share one cell, so the buttons below keep their place. */}
        <div className="mt-2 grid text-[13px] leading-normal text-ink-2">
          {SESSION_MODES.map(({ id, desc }) => (
            <p
              key={id}
              className={`[grid-area:1/1] ${sessionType === id ? '' : 'invisible'}`}
              aria-hidden={sessionType === id ? undefined : true}
            >
              {desc}
            </p>
          ))}
        </div>

        <div className="ui-mode-panel-actions">
          <button
            type="button"
            data-start="true"
            onClick={onStart}
            className="ui-btn ui-btn-primary min-h-14 w-full !text-base"
          >
            Грати у «{world.name}»
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
          <button type="button" onClick={onOpenTeamLobby} className="ui-btn ui-btn-secondary w-full">
            <Users className="h-4 w-4" aria-hidden="true" />
            Командна гра
          </button>
        </div>
      </div>
    </div>
  </Modal>
);
