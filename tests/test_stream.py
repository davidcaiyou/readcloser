"""Protocol regression tests for 随句读. No live account or network needed."""
import io
import json
from pathlib import Path
import sys
import unittest
from types import SimpleNamespace

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'plugin'))
import reader


class StreamTests(unittest.TestCase):
    def test_only_answer_text_for_active_turn(self):
        responses = [{'id': i, 'result': result} for i, result in enumerate((
            {}, {'config': {}}, {'thread': {'id': 't'}}, {'turn': {'id': 'u'}}
        ), 1)]

        responses.insert(2, {'id': 5, 'result': {'data': [{'model':'test', 'isDefault':True}]}})

        def event(method, **params):
            data = dict(threadId='t', turnId='u')
            data.update(params)
            responses.append(dict(method=method, params=data))

        def message(phase, key):
            event('item/started', item=dict(type='agentMessage', phase=phase, id=key))

        message('commentary', 'c')
        event('item/agentMessage/delta', itemId='c', delta='ignore')
        message('final_answer', 'a')
        event('item/reasoning/textDelta', itemId='a', delta='ignore')
        event('item/agentMessage/delta', itemId='a', delta='ignore', turnId='other')
        event('item/agentMessage/delta', itemId='a', delta='先读')
        event('item/agentMessage/delta', itemId='a', delta='主句')
        event('item/completed', item=dict(id='a', type='agentMessage',
              phase='final_answer', text='先读主句'))
        event('turn/completed', turn={'id': 'u', 'status': 'completed'})
        proc = SimpleNamespace(stdin=io.StringIO(), stdout=io.StringIO(
            ''.join(json.dumps(r)+'\n' for r in responses)))
        seen = []
        token = reader.DELTA.set(seen.append)
        try:
            self.assertEqual(reader.read_answer(proc, 'test', '/tmp'), '先读主句')
            self.assertEqual(seen, ['先读', '主句'])
        finally:
            reader.DELTA.reset(token)
