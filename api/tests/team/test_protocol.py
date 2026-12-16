import json

import pytest

from src.team import constants as c
from src.team.protocol import (
    CreateRoom,
    Hello,
    JoinRoom,
    LeaveRoom,
    ProtocolError,
    QueueJoin,
    QueueLeave,
    Resume,
    RetrySettlement,
    SetReady,
    SubmitAnswer,
    SwitchTeam,
    parse_client_message,
)


def fail(raw: str) -> str:
    """The error code a raw message is rejected with."""
    with pytest.raises(ProtocolError) as info:
        parse_client_message(raw)
    return info.value.code


def test_valid_commands_parse_to_typed_values() -> None:
    assert parse_client_message('{"type":"hello"}') == Hello()
    assert parse_client_message('{"type":"queue_join","format":"duel"}') == QueueJoin(format='duel')
    assert parse_client_message('{"type":"queue_leave"}') == QueueLeave()
    assert parse_client_message('{"type":"create_room","format":"duel"}') == CreateRoom(format='duel')
    assert parse_client_message('{"type":"join_room","roomCode":"  ab23cd "}') == JoinRoom(code='AB23CD')
    assert parse_client_message('{"type":"switch_team","team":"omega"}') == SwitchTeam(team_id='omega')
    assert parse_client_message('{"type":"set_ready","ready":true}') == SetReady(ready=True)
    assert parse_client_message('{"type":"leave_room"}') == LeaveRoom()
    assert parse_client_message('{"type":"submit_answer","roundId":"r1","choiceId":"c1"}') == SubmitAnswer(
        round_id='r1', choice_id='c1'
    )
    assert parse_client_message('{"type":"resume","roomCode":"ABC123","seed":42}') == Resume(
        room_code='ABC123', seed=42
    )
    assert parse_client_message('{"type":"retry_settlement"}') == RetrySettlement()


@pytest.mark.parametrize('raw', ['not json', '[]', 'null', '"text"', '{}', '{"type": 7}'])
def test_non_command_payloads_are_bad_requests(raw: str) -> None:
    assert fail(raw) == 'bad_request'


def test_unknown_type_is_rejected() -> None:
    assert fail('{"type":"create_team_room"}') == 'unknown_type'


def test_oversized_message_is_rejected_before_parsing() -> None:
    padding = 'x' * c.MAX_CLIENT_MESSAGE_BYTES
    assert fail(json.dumps({'type': 'hello', 'pad': padding})) == 'message_too_large'


@pytest.mark.parametrize(
    'raw',
    [
        '{"type":"queue_join"}',
        '{"type":"queue_join","format":"team5v5"}',
        '{"type":"create_room","format":7}',
    ],
)
def test_format_must_be_known(raw: str) -> None:
    assert fail(raw) == 'bad_format'


@pytest.mark.parametrize(
    'raw',
    [
        '{"type":"join_room"}',
        '{"type":"join_room","roomCode":""}',
        '{"type":"join_room","roomCode":"AB-12"}',
        '{"type":"join_room","roomCode":"ABCDEFGHIJKLMNOP"}',
        '{"type":"join_room","roomCode":42}',
    ],
)
def test_room_code_is_short_and_alphanumeric(raw: str) -> None:
    assert fail(raw) == 'bad_request'


def test_ready_must_be_a_real_boolean() -> None:
    assert fail('{"type":"set_ready","ready":"yes"}') == 'bad_request'
    assert fail('{"type":"set_ready","ready":1}') == 'bad_request'
    assert fail('{"type":"set_ready"}') == 'bad_request'


@pytest.mark.parametrize('seed', [0, -1, c.MAX_SEED + 1, True, 1.5, '7'])
def test_seed_bounds_and_types(seed: object) -> None:
    assert fail(json.dumps({'type': 'resume', 'roomCode': 'ABC123', 'seed': seed})) == 'bad_request'


def test_seed_at_bounds_is_accepted() -> None:
    assert parse_client_message(
        json.dumps({'type': 'resume', 'roomCode': 'ABC123', 'seed': c.MAX_SEED})
    ) == Resume(room_code='ABC123', seed=c.MAX_SEED)


@pytest.mark.parametrize(
    'raw',
    [
        '{"type":"submit_answer","choiceId":"c1"}',
        '{"type":"submit_answer","roundId":"r1"}',
        '{"type":"submit_answer","roundId":"","choiceId":"c1"}',
        '{"type":"submit_answer","roundId":"r1","choiceId":7}',
        '{"type":"submit_answer","roundId":"r1","choiceId":"' + 'c' * 65 + '"}',
    ],
)
def test_answers_need_bounded_ids(raw: str) -> None:
    assert fail(raw) == 'bad_request'


def test_identity_fields_are_ignored_not_trusted() -> None:
    # A client-supplied uid or callsign cannot change who the command is for; the parser keeps no such field.
    command = parse_client_message(
        '{"type":"queue_join","format":"duel","uid":"someone-else","callsign":"X"}'
    )
    assert command == QueueJoin(format='duel')


def test_mode_is_parsed_when_valid_and_rejected_when_unknown() -> None:
    assert parse_client_message('{"type":"queue_join","format":"duel","mode":"terminal"}') == QueueJoin(
        format='duel', mode='terminal'
    )
    assert parse_client_message(
        '{"type":"queue_join","format":"duel","mode":"classic","topic":"algebra","difficulty":"hard"}'
    ) == QueueJoin(format='duel', mode='classic', topic='algebra', difficulty='hard')
    assert parse_client_message(
        '{"type":"create_room","format":"duel","mode":"treasure","topic":"physics","difficulty":"easy"}'
    ) == CreateRoom(format='duel', mode='treasure', topic='physics', difficulty='easy')
    assert fail('{"type":"queue_join","format":"team2v2"}') == 'bad_format'
    assert fail('{"type":"queue_join","format":"duel","mode":"bureau"}') == 'bad_mode'
    assert fail('{"type":"queue_join","format":"duel","mode":"tower"}') == 'bad_mode'
    assert fail('{"type":"create_room","format":"duel","mode":"alchemist"}') == 'bad_mode'
    assert fail('{"type":"queue_join","format":"duel","mode":"chess"}') == 'bad_mode'
    assert fail('{"type":"create_room","format":"duel","mode":123}') == 'bad_mode'
    assert fail('{"type":"queue_join","format":"duel","topic":"history"}') == 'bad_topic'
    assert fail('{"type":"create_room","format":"duel","difficulty":"extreme"}') == 'bad_difficulty'
