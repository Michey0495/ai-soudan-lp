import { useEffect } from "react";
import { Footer } from "../sections/Footer";

const sections = [
  {
    id: "operator",
    title: "運営者",
    paragraphs: ["「AIの相談所」は、EZOAI（代表 安田 光喜）が運営します。"],
  },
  {
    id: "collected",
    title: "取得する情報",
    paragraphs: ["取得するのは、予約フォームに入力されたお名前（仮名可）、メールアドレス、希望日時、相談内容です。"],
  },
  {
    id: "purpose",
    title: "利用目的",
    paragraphs: [
      "取得した情報は、無料相談の日程調整と実施、相談後の連絡に利用します。",
    ],
  },
  {
    id: "third-party",
    title: "第三者提供",
    paragraphs: ["法令に基づく場合を除き、本人の同意なく第三者に提供しません。"],
  },
  {
    id: "outsourcing",
    title: "委託",
    paragraphs: [
      "メールの送受信とWebサイトの配信には、外部のサービスを利用します。利用先は、メールサーバーとホスティングの事業者です。",
    ],
  },
  {
    id: "retention",
    title: "保管期間と安全管理",
    paragraphs: ["情報は、相談対応に必要な期間だけ保管します。不要になった情報は削除します。"],
  },
  {
    id: "requests",
    title: "開示、訂正、削除の請求",
    paragraphs: ["開示、訂正、削除の請求は、予約フォームから受け付けます。本人確認のうえ対応します。"],
  },
  {
    id: "revision",
    title: "改定",
    paragraphs: ["内容を改定した場合は、このページに掲載します。"],
  },
];

export function Privacy() {
  // 本文は描画後に現れるため、#operator への移動をここで行う
  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView();
  }, []);

  return (
    <>
      <header className="border-b border-ink-100 bg-white">
        <div className="container-content py-4">
          <a href="/" className="inline-block">
            <img src="/logo.png" alt="AIの相談所" className="h-10 w-auto" />
          </a>
        </div>
      </header>
      <main className="section bg-white">
        <div className="container-content">
          <div className="max-w-2xl mx-auto">
            <h1 className="section-title">プライバシーポリシー</h1>
            {sections.map((section) => (
              <section key={section.id} id={section.id} className="mt-10">
                <h2 className="text-lg md:text-xl font-bold mb-3">{section.title}</h2>
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph} className="text-sm md:text-base text-ink-700 leading-relaxed">
                    {paragraph}
                  </p>
                ))}
              </section>
            ))}
            <p className="mt-12 text-sm text-ink-500">制定日 2026年12月23日</p>
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}
