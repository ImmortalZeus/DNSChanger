import React from 'react';

type LoadingAction = 'apply' | 'clear' | null;

interface ActionButtonsProps {
  onApply: () => void;
  onClear: () => void;
  onRefresh: () => void;
  loading: boolean;
  loadingAction: LoadingAction;
  applyDisabled?: boolean;
  shake?: boolean;
}

export const ActionButtons: React.FC<ActionButtonsProps> = ({
  onApply,
  onClear,
  onRefresh,
  loading,
  loadingAction,
  applyDisabled = false,
  shake = false
}) => {
  return (
    <div className={`actions ${shake ? 'shake' : ''}`}>
      <button
        className={`btn btn-primary ${applyDisabled || loading ? 'disabled' : ''}`}
        onClick={onApply}
        disabled={loading || applyDisabled}
      >
        {loadingAction === 'apply' ? 'Applying...' : 'Apply DNS'}
      </button>
      <button
        className={`btn btn-secondary ${loading ? 'disabled' : ''}`}
        onClick={onClear}
        disabled={loading}
      >
        {loadingAction === 'clear' ? 'Clearing...' : 'Clear DNS'}
      </button>
      <button
        className={`btn btn-icon ${loading ? 'disabled' : ''}`}
        onClick={onRefresh}
        disabled={loading}
        title="Refresh"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M23 4v6h-6M1 20v-6h6"/>
          <path d="M3.51 9a9 9 0 0114.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0020.49 15"/>
        </svg>
      </button>
    </div>
  );
};
