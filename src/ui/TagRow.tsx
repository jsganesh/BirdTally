import { TAGS, type Tag } from '../core/tags';
import { toggleTag } from '../store';
import { useI18n } from '../i18n';

/** One toggle per notebook mark. `only` limits the row to the quick ones, for the toast. */
export function TagRow({ id, tags, only, onTap }: { id: string; tags?: string[]; only?: readonly Tag[]; onTap?: () => void }) {
  const { t: tr } = useI18n();
  const shown = only ? TAGS.filter((t) => only.includes(t.tag)) : TAGS;

  return (
    <div className="tags" role="group" aria-label={tr('tag.group')}>
      {shown.map((t) => (
        <button
          key={t.tag}
          className="tag"
          aria-pressed={!!tags?.includes(t.tag)}
          aria-label={tr(`tag.${t.tag}`)}
          title={tr(`tag.${t.tag}`)}
          onClick={() => {
            void toggleTag(id, t.tag);
            onTap?.();
          }}
        >
          {t.mark}
        </button>
      ))}
    </div>
  );
}
