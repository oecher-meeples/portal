import "@testing-library/jest-dom/vitest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MeepleContact } from "@/components/widgets/contact/meeple-contact";

const fetchContactDialogMeepleMock = vi.fn();
vi.mock("@/lib/members/contact-dialog", () => ({
  fetchContactDialogMeeple: (...args: unknown[]) =>
    fetchContactDialogMeepleMock(...args),
}));

afterEach(cleanup);

const CONTACT = {
  profilePictureUrl: "https://example.org/anna.png",
  contact: {
    mailHref: "mailto:anna@example.org",
    telegramHref: null,
    signalHref: null,
    discordHandle: null,
    address: null,
  },
  profileHref: "/profil/anna",
};

function renderContact(props: Partial<Parameters<typeof MeepleContact>[0]>) {
  fetchContactDialogMeepleMock.mockResolvedValue(CONTACT);
  return render(
    <MeepleContact
      name="Anna Beispiel"
      profilePictureUrl="https://example.org/anna.png"
      meepleId="m-1"
      {...props}
    />,
  );
}

describe("MeepleContact (#962)", () => {
  it("opens the contact dialog when the name is clicked", async () => {
    renderContact({});

    fireEvent.click(screen.getByText("Anna Beispiel"));

    expect(
      await screen.findByText("Anna Beispiel kontaktieren"),
    ).toBeInTheDocument();
    expect(fetchContactDialogMeepleMock).toHaveBeenCalledWith("m-1");
  });

  it("opens the same contact dialog when the image is clicked, not an enlarged picture", async () => {
    renderContact({});

    // Der Avatar zeigt hier seine Initiale (jsdom lädt kein Bild).
    fireEvent.click(screen.getByText("A"));

    expect(
      await screen.findByText("Anna Beispiel kontaktieren"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /vergrößern/ }),
    ).not.toBeInTheDocument();
  });

  it("is a single trigger for image and name", () => {
    renderContact({});

    expect(screen.getAllByRole("button")).toHaveLength(1);
  });

  it("can show only the name or only the image", () => {
    const { unmount } = renderContact({ showImage: false });
    expect(screen.queryByText("A")).not.toBeInTheDocument();
    expect(screen.getByText("Anna Beispiel")).toBeInTheDocument();
    unmount();

    renderContact({ showName: false });
    expect(screen.getByText("A")).toBeInTheDocument();
    expect(screen.queryByText("Anna Beispiel")).not.toBeInTheDocument();
  });

  it("stacks image above name when vertical", () => {
    renderContact({ orientation: "vertical" });

    expect(screen.getByRole("button")).toHaveClass("flex-col");
  });

  it("uses preloaded contact data and stays plain without any contact channel", () => {
    renderContact({
      meepleId: undefined,
      contact: {
        profilePictureUrl: null,
        contact: CONTACT.contact,
        profileHref: null,
      },
    });
    expect(screen.getByRole("button")).toBeInTheDocument();
    cleanup();

    renderContact({
      meepleId: undefined,
      contact: {
        profilePictureUrl: null,
        contact: {
          mailHref: null,
          telegramHref: null,
          signalHref: null,
          discordHandle: null,
          address: null,
        },
        profileHref: null,
      },
    });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText("Anna Beispiel")).toBeInTheDocument();
  });

  it("links the name to the profile without contact data", () => {
    renderContact({ meepleId: undefined, href: "/profil/anna" });

    expect(screen.getByRole("link", { name: "Anna Beispiel" })).toHaveAttribute(
      "href",
      "/profil/anna",
    );
  });
});
