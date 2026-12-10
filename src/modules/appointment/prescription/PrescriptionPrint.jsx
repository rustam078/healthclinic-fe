import PrescriptionContent, { WEIGHT_BOX, rxArea } from './PrescriptionSheet';
import { hasInk, inkToDataUrl } from './ink';

/** Printed prescription: the same sheet as the pad, with the doctor's ink as an image in the Rx area. */
export default function PrescriptionPrint({ template, appointment, strokes, weightStrokes, followUpDate }) {
  const { ratio } = rxArea(template);
  const weightWritten = hasInk(weightStrokes || []);
  return (
    <PrescriptionContent
      template={template}
      appointment={appointment}
      followUpDate={followUpDate}
      hasWeightInk={weightWritten}
      weight={weightWritten ? <img src={inkToDataUrl(weightStrokes, WEIGHT_BOX.height / WEIGHT_BOX.width, 400)} alt="Weight" className="absolute inset-0 h-full w-full" /> : null}
      rx={<img src={inkToDataUrl(strokes, ratio)} alt="Prescription" className="absolute inset-0 h-full w-full" />}
    />
  );
}
