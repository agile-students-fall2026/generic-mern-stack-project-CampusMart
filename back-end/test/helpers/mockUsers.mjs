import { mock } from "node:test"
import User from "../../models/User.js"

export function mockUsers() {
    const users = new Map()

    const create = mock.method(User, "create", async (fields) => {
        const user = new User(fields)
        await user.validate()
        // act like the unique email index in MongoDB
        if (users.has(user.email)) {
            const error = new Error("duplicate key")
            error.code = 11000
            throw error
        }
        users.set(user.email, user)
        return user
    })

    const findOne = mock.method(User, "findOne", async ({ email }) => {
        return users.get(email) ?? null
    })

    return () => {
        create.mock.restore()
        findOne.mock.restore()
    }
}