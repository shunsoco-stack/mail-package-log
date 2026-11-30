"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAppData } from "./app-provider";
import { Icon } from "./icon";
import { PackageForm } from "./package-form";
import { japanDateTime } from "@/lib/dates";
import { createEntityId } from "@/lib/entity-id";
import { packageHref } from "@/lib/package-links";
import { registerPackage } from "@/lib/packages";

export function NewPackage() {
  const { data, now, updateData } = useAppData();
  const router = useRouter();

  return (
    <>
      <Link className="back-link" href="/packages">
        <Icon name="back" size={17} />
        受領簿へ戻る
      </Link>
      <header className="page-header">
        <div>
          <h1>新規受領を登録</h1>
          <p className="page-intro">届いたものと預かり場所を記録します。</p>
        </div>
      </header>
      {data ? (
        <PackageForm
          data={data}
          now={now}
          onSave={(input, initialStatus) => {
            const id = createEntityId("entry");
            const result = registerPackage(
              data,
              input,
              japanDateTime(new Date()),
              id,
              initialStatus,
            );
            if (!result.ok) return result.error;
            updateData(result.value);
            router.push(packageHref(id));
            return null;
          }}
          cancel={
            <Link className="button button-secondary" href="/packages">
              キャンセル
            </Link>
          }
        />
      ) : (
        <p className="empty-state" role="status">
          受領簿を読み込んでいます。
        </p>
      )}
    </>
  );
}
