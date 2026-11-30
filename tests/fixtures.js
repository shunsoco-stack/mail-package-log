const now = new Date("2026-11-30T15:10:00Z");
const nowText = "2026-12-01T00:10";

const input = {
  receivedAt: "2026-11-29T00:10",
  categoryId: "parcel",
  description: "会議資料の小包",
  recipientId: "general",
  staffId: "desk",
  location: "受付カウンター",
  reference: "TE-青",
  sender: "企画資料室",
  handling: "水濡れ注意",
};

function fixture() {
  return {
    version: 1,
    recipients: [
      { id: "general", name: "総務室", kind: "department" },
      { id: "accounting", name: "経理担当", kind: "person" },
      { id: "unused", name: "制作担当", kind: "person" },
    ],
    staff: [{ id: "desk", name: "受付担当" }],
    categories: [
      { id: "parcel", name: "宅配" },
      { id: "mail", name: "郵便" },
    ],
    packages: [
      { ...input, id: "held", status: "held" },
      {
        ...input,
        id: "notified",
        status: "notified",
        description: "保管棚の備品見本",
        reference: "TE-白",
        notifiedAt: "2026-11-30T10:25",
      },
      {
        ...input,
        id: "delivered",
        status: "delivered",
        description: "整理用の封筒",
        categoryId: "mail",
        recipientId: "accounting",
        reference: "TE-黄",
        receivedAt: "2026-11-28T10:20",
        deliveredAt: "2026-11-29T09:30",
        deliveredTo: "proxy",
        proxyName: "経理室の代理",
      },
      {
        ...input,
        id: "notice",
        status: "notice",
        description: "再配達の案内",
        categoryId: "mail",
        recipientId: "accounting",
        reference: "",
        receivedAt: "2026-12-01T00:07",
      },
      {
        ...input,
        id: "returned",
        status: "returned",
        description: "同封物のある返送用封筒",
        categoryId: "mail",
        recipientId: "accounting",
        reference: "TE-赤",
        returnedAt: "2026-11-30T09:30",
      },
    ],
  };
}

module.exports = { now, nowText, input, fixture };
