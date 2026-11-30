import { useState, type FormEvent } from "react";
import { addCategory, renameCategory } from "@/lib/packages";
import { createEntityId } from "@/lib/entity-id";
import type { AppData, Category } from "@/lib/types";

const newCategory = Symbol("newCategory");

function CategoryForm({
  category,
  onSave,
  onCancel,
}: {
  category?: Category;
  onSave: (name: string) => void;
  onCancel: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    onSave(String(formData.get("name") ?? ""));
  }

  return (
    <form className="directory-form" onSubmit={submit}>
      <label className="field">
        <span>区分名</span>
        <input name="name" defaultValue={category?.name} required />
      </label>
      <div className="button-row">
        <button className="button button-primary" type="submit">
          {category ? "変更を保存" : "区分を追加"}
        </button>
        <button className="button button-secondary" type="button" onClick={onCancel}>
          キャンセル
        </button>
      </div>
    </form>
  );
}

export function CategoryDirectory({
  data,
  onChange,
}: {
  data: AppData;
  onChange: (data: AppData) => string | null;
}) {
  const [editing, setEditing] = useState<string | typeof newCategory | null>(null);
  const [feedback, setFeedback] = useState<{
    message: string;
    error?: boolean;
    categoryId?: string;
  }>();

  function openEditor(id: string | typeof newCategory | null) {
    setFeedback(undefined);
    setEditing(id);
  }

  function saveCategory(name: string, id?: string) {
    const result = id
      ? renameCategory(data, id, name)
      : addCategory(data, { id: createEntityId("category"), name });

    if (!result.ok) {
      setFeedback({ message: result.error, error: true, categoryId: id });
      return;
    }

    const saveError = onChange(result.value);
    if (saveError) {
      setFeedback({ message: saveError, error: true, categoryId: id });
      return;
    }
    setEditing(null);
    setFeedback({
      message: id ? "区分名を変更しました。" : "区分を追加しました。",
      categoryId: id,
    });
  }

  function feedbackFor(categoryId?: string) {
    if (!feedback || feedback.categoryId !== categoryId) return null;

    return (
      <p
        className={feedback.error ? "notice notice-error" : "notice"}
        role={feedback.error ? "alert" : "status"}
      >
        {feedback.message}
      </p>
    );
  }

  return (
    <section className="surface directory-section" aria-labelledby="categories-title">
      <div className="secondary-section-header">
        <div>
          <h2 id="categories-title" className="section-heading">
            区分
          </h2>
          <p className="muted">郵便や宅配の分類を編集できます。</p>
        </div>
        <button
          className="button button-secondary"
          type="button"
          aria-expanded={editing === newCategory}
          onClick={() => openEditor(editing === newCategory ? null : newCategory)}
        >
          区分を追加
        </button>
      </div>
      {editing === newCategory && (
        <CategoryForm onSave={saveCategory} onCancel={() => openEditor(null)} />
      )}
      {feedbackFor()}
      <ul className="directory-list">
        {data.categories.map((category) => (
          <li key={category.id} className="directory-entry">
            <div className="directory-row directory-row-category">
              <strong>{category.name}</strong>
              <button
                className="button button-secondary"
                type="button"
                aria-label={category.name + "を編集"}
                aria-expanded={editing === category.id}
                onClick={() => openEditor(editing === category.id ? null : category.id)}
              >
                編集
              </button>
            </div>
            {editing === category.id && (
              <CategoryForm
                category={category}
                onSave={(name) => saveCategory(name, category.id)}
                onCancel={() => openEditor(null)}
              />
            )}
            {feedbackFor(category.id)}
          </li>
        ))}
      </ul>
    </section>
  );
}
