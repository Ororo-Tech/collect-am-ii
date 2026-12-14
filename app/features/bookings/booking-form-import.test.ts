import { describe, expect, test } from "vitest";

import { allQuestions, publishProblems } from "./booking-form";
import {
  formFromConnectedForm,
  guessQuestionType,
} from "./booking-form-import";

describe("guessQuestionType()", () => {
  test("given: answers of one kind, should: guess the question's type", () => {
    expect(guessQuestionType(["Yes", "no", "YES"])).toEqual("yesNo");
    expect(guessQuestionType(["2", "10", "0"])).toEqual("number");
    expect(guessQuestionType(["2026-12-19", "2027-01-02"])).toEqual("date");
    expect(guessQuestionType(["18:30", "9:00"])).toEqual("time");
    expect(guessQuestionType(["Red", "Gold", "red", "Gold"])).toEqual("choice");
    expect(guessQuestionType(["Ikeja", "Lekki"])).toEqual("shortText");
    expect(guessQuestionType(["x".repeat(200)])).toEqual("longText");
    expect(guessQuestionType([])).toEqual("shortText");
  });
});

describe("formFromConnectedForm()", () => {
  test("given: a connected form with roles and prices, should: copy its questions, types and prices", () => {
    const content = formFromConnectedForm({
      answers: new Map([
        ["pkg", ["Gold package", "Silver package", "Gold package"]],
        ["kids", ["4", "10"]],
        ["colour", ["Red", "Blue", "Red", "Blue"]],
      ]),
      fieldMap: {
        customerName: "who",
        eventTime: "when",
        package: "pkg",
        phone: "tel",
      },
      questions: [
        { itemId: "who", question: "Your name" },
        { itemId: "tel", question: "WhatsApp number" },
        { itemId: "pkg", question: "Package" },
        { itemId: "kids", question: "Number of children" },
        { itemId: "when", question: "Start time" },
        { itemId: "colour", question: "Theme colour" },
      ],
      quoteMap: {
        cautionMinor: 2_000_000,
        rules: [
          { itemId: "pkg", kind: "answer", productId: "gold", text: "Gold" },
          {
            itemId: "pkg",
            kind: "answer",
            productId: "diamond",
            text: "Diamond",
          },
          { itemId: "kids", kind: "count", productId: "child" },
          { kind: "after", productId: "night", time: "19:00" },
        ],
      },
    });

    const questions = allQuestions(content);
    expect(
      questions.map((question) => [
        question.label,
        question.type,
        question.role,
      ]),
    ).toEqual([
      ["Your name", "shortText", "customerName"],
      ["WhatsApp number", "phone", "phone"],
      ["Package", "choice", "package"],
      ["Number of children", "number", null],
      ["Start time", "time", "eventTime"],
      ["Theme colour", "choice", null],
    ]);
    expect(
      questions[2]?.options.map((option) => [option.label, option.productId]),
    ).toEqual([
      ["Gold package", "gold"],
      ["Silver package", null],
      ["Diamond", "diamond"],
    ]);
    expect(questions[3]?.productId).toEqual("child");
    expect(questions[4]).toMatchObject({
      afterTime: "19:00",
      productId: "night",
    });
    expect(content.settings.cautionMinor).toEqual(2_000_000);
    expect(
      publishProblems(content, new Set(["gold", "diamond", "child", "night"])),
    ).toEqual([]);
  });
});
