export const conversations = [
    {
        id: 1,
        name: "Yasmine Bennani",
        avatar: "/avatars/yasmine.jpg",
        lastMessage: "Is the studio still available?",
        time: "10:42 AM",

        messages: [
            {
                id: 1,
                text: "Hello Yasmine! How can I help you?",
                isMine: true
            },
            {
                id: 2,
                text: "Is the studio still available?",
                isMine: false
            }
        ]
    },
    {
        id: 2,
        name: "Mehdi Alami",
        avatar: "/avatars/mehdi.jpg",
        lastMessage: "Thanks for your message!",
        time: "9:15 AM",

        messages: [
            {
                id: 1,
                text: "Hello! Are you looking for a roommate?",
                isMine: true
            },
            {
                id: 2,
                text: "Yes, I am looking in Benguerir.",
                isMine: false
            },
            {
                id: 3,
                text: "Thanks for your message!",
                isMine: false
            }
        ]
    },
    {
        id: 3,
        name: "Salma Tazi",
        avatar: "/avatars/salma.jpg",
        lastMessage: "Let's schedule a viewing.",
        time: "Yesterday",

        messages: [
            {
                id: 1,
                text: "Hello! I am interested in the apartment.",
                isMine: false
            },
            {
                id: 2,
                text: "Are you available this weekend?",
                isMine: true
            },
            {
                id: 3,
                text: "Let's schedule a viewing.",
                isMine: false
            }
        ]
    }
];